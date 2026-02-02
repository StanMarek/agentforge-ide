//! AgentForge - High-performance IDE for orchestrating AI coding agents.
//!
//! This is the main library crate that initializes the Tauri application
//! and sets up all the modules.

pub mod agents;
pub mod commands;
pub mod git;
pub mod state;
pub mod workspace;

use tauri::Manager;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::commands::{
    agent_commands::{
        get_agent_status, list_agents, resize_agent_terminal, restart_agent, send_agent_input,
        spawn_agent, stop_agent, stop_all_agents,
    },
    git_commands::{git_commit, git_diff, git_stage, git_status, git_unstage},
    workspace_commands::{create_worktree, list_worktrees, remove_worktree},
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
        .invoke_handler(tauri::generate_handler![
            greet,
            // Agent commands
            spawn_agent,
            stop_agent,
            stop_all_agents,
            restart_agent,
            send_agent_input,
            resize_agent_terminal,
            get_agent_status,
            list_agents,
            // Git commands
            git_status,
            git_diff,
            git_stage,
            git_unstage,
            git_commit,
            // Workspace commands
            list_worktrees,
            create_worktree,
            remove_worktree,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
