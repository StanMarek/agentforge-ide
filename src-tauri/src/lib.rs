//! AgentForge - High-performance IDE for orchestrating AI coding agents.
//!
//! This is the main library crate that initializes the Tauri application
//! and sets up all the modules.

pub mod agents;
pub mod commands;
pub mod git;
pub mod state;
pub mod workspace;

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::Manager;

/// Guard to prevent multiple concurrent shutdown attempts.
static SHUTDOWN_INITIATED: AtomicBool = AtomicBool::new(false);
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::commands::{
    agent_commands::{get_agent_status, list_agents, spawn_agent, stop_agent, stop_all_agents},
    git_commands::{git_commit, git_diff, git_stage, git_status, git_unstage},
    project_commands::{check_requirements, close_project, get_project, open_project},
    workspace_commands::{
        create_managed_worktree, delete_managed_worktree, get_worktree, list_managed_worktrees,
        merge_worktree, open_worktree_terminal, refresh_worktree_status, spawn_agent_for_worktree,
        stop_agent_for_worktree,
    },
};
use crate::state::AppState;

/// Initialize the tracing subscriber for logging.
fn init_tracing() {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "agentforge=debug,tauri=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! Welcome to AgentForge.", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    init_tracing();
    tracing::info!("Starting AgentForge");

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::new())
        .setup(|app| {
            // Pass AppHandle to AgentManager for event emission
            let state = app.state::<AppState>();
            let handle = app.handle().clone();

            // Use block_on to set the app handle synchronously during setup
            tauri::async_runtime::block_on(async {
                state.agent_manager.set_app_handle(handle).await;
            });
            tracing::debug!("AppHandle set on AgentManager");

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Prevent immediate close
                api.prevent_close();

                // Guard against multiple concurrent shutdown attempts
                if SHUTDOWN_INITIATED
                    .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                    .is_err()
                {
                    tracing::debug!("Shutdown already in progress, ignoring duplicate close request");
                    return;
                }

                let app_handle = window.app_handle().clone();

                // Spawn async task for cleanup
                tauri::async_runtime::spawn(async move {
                    let state = app_handle.state::<AppState>();

                    tracing::info!("Window close requested, cleaning up agents...");

                    // Graceful shutdown with 3 second timeout
                    let count = state
                        .agent_manager
                        .graceful_shutdown(Duration::from_secs(3))
                        .await;

                    tracing::info!(count, "Agent cleanup complete, exiting application");

                    // Exit the application - using exit() instead of window.close() to avoid
                    // triggering another CloseRequested event
                    app_handle.exit(0);
                });
            }
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            // Agent commands
            spawn_agent,
            stop_agent,
            stop_all_agents,
            get_agent_status,
            list_agents,
            // Project commands
            open_project,
            get_project,
            close_project,
            check_requirements,
            // Worktree commands
            list_managed_worktrees,
            get_worktree,
            create_managed_worktree,
            delete_managed_worktree,
            spawn_agent_for_worktree,
            stop_agent_for_worktree,
            open_worktree_terminal,
            refresh_worktree_status,
            merge_worktree,
            // Git commands
            git_status,
            git_diff,
            git_stage,
            git_unstage,
            git_commit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
