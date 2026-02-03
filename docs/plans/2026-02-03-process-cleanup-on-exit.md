# Process Cleanup on App Exit - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ensure all agent processes are gracefully cleaned up when the application exits, preventing orphan processes.

**Architecture:** Add a Tauri window event handler that intercepts close requests, calls a new `graceful_shutdown()` method on AgentManager that sends SIGTERM to all processes, waits up to 3 seconds for them to exit, then SIGKILL any remaining processes before allowing the app to close.

**Tech Stack:** Rust, Tauri 2.0, tokio, libc (Unix signals)

---

## Task 1: Add `graceful_shutdown()` method to AgentManager

**Files:**
- Modify: `src-tauri/src/agents/manager.rs:264-686`

**Step 1: Add imports for Duration and Instant**

At the top of the file (around line 6), add to the existing imports:

```rust
use std::time::{Duration, Instant};
```

**Step 2: Add the `graceful_shutdown()` method**

Add this method after `stop_all_agents()` (after line 558):

```rust
    /// Gracefully shutdown all agents with timeout and force kill.
    ///
    /// This method is designed for app exit cleanup:
    /// 1. Send SIGTERM to all running agents
    /// 2. Wait up to `timeout` for processes to exit gracefully
    /// 3. Force kill (SIGKILL) any remaining processes
    /// 4. Clear all agent resources
    ///
    /// Returns the number of agents that were cleaned up.
    pub async fn graceful_shutdown(&self, timeout: Duration) -> usize {
        tracing::info!("Starting graceful shutdown of all agents");

        // Phase 1: Send SIGTERM to all running agents
        let agent_pids: Vec<(Uuid, Option<u32>)> = {
            let mut agents = self.agents.write().await;
            agents
                .values_mut()
                .filter(|a| !matches!(a.status, AgentStatus::Stopped))
                .map(|agent| {
                    agent.status = AgentStatus::Stopping;

                    // Send SIGTERM
                    let pid = if let Some(ref child_handle) = agent.process {
                        let pid = child_handle.process_id();
                        #[cfg(unix)]
                        if let Some(p) = pid {
                            if let Ok(pid_t) = libc::pid_t::try_from(p) {
                                #[allow(unsafe_code)]
                                unsafe {
                                    libc::kill(pid_t, libc::SIGTERM);
                                }
                                tracing::debug!(agent_id = %agent.id, pid = p, "Sent SIGTERM");
                            }
                        }
                        pid
                    } else {
                        None
                    };

                    // Drop PTY master to signal EOF
                    agent.pty_master = None;

                    (agent.id, pid)
                })
                .collect()
        };

        if agent_pids.is_empty() {
            tracing::info!("No agents to shutdown");
            return 0;
        }

        let count = agent_pids.len();
        tracing::info!(count, "Sent SIGTERM to agents, waiting for graceful exit");

        // Phase 2: Wait for processes to exit (poll every 100ms)
        let start = Instant::now();
        let poll_interval = Duration::from_millis(100);

        while start.elapsed() < timeout {
            let mut all_exited = true;

            {
                let agents = self.agents.read().await;
                for (id, pid) in &agent_pids {
                    if let Some(agent) = agents.get(id) {
                        if let Some(ref child_handle) = agent.process {
                            let mut child = child_handle.lock().await;
                            match child.try_wait() {
                                Ok(Some(_status)) => {
                                    // Process has exited
                                    tracing::debug!(agent_id = %id, "Process exited gracefully");
                                }
                                Ok(None) => {
                                    // Still running
                                    all_exited = false;
                                }
                                Err(e) => {
                                    tracing::warn!(agent_id = %id, error = %e, "Error checking process status");
                                }
                            }
                        }
                    }
                }
            }

            if all_exited {
                tracing::info!("All agents exited gracefully");
                break;
            }

            tokio::time::sleep(poll_interval).await;
        }

        // Phase 3: Force kill any remaining processes
        #[cfg(unix)]
        {
            let agents = self.agents.read().await;
            for (id, pid) in &agent_pids {
                if let Some(p) = pid {
                    if let Some(agent) = agents.get(id) {
                        if let Some(ref child_handle) = agent.process {
                            let mut child = child_handle.lock().await;
                            if let Ok(None) = child.try_wait() {
                                // Still running, force kill
                                if let Ok(pid_t) = libc::pid_t::try_from(*p) {
                                    #[allow(unsafe_code)]
                                    unsafe {
                                        libc::kill(pid_t, libc::SIGKILL);
                                    }
                                    tracing::warn!(agent_id = %id, pid = p, "Force killed agent with SIGKILL");
                                }
                            }
                        }
                    }
                }
            }
        }

        #[cfg(windows)]
        {
            let agents = self.agents.read().await;
            for (id, _pid) in &agent_pids {
                if let Some(agent) = agents.get(id) {
                    if let Some(ref child_handle) = agent.process {
                        let mut child = child_handle.lock().await;
                        if let Ok(None) = child.try_wait() {
                            // Still running, force kill
                            if let Err(e) = child.kill() {
                                tracing::warn!(agent_id = %id, error = %e, "Failed to force kill agent");
                            } else {
                                tracing::warn!(agent_id = %id, "Force killed agent");
                            }
                        }
                    }
                }
            }
        }

        // Phase 4: Mark all as stopped and clear
        {
            let mut agents = self.agents.write().await;
            for agent in agents.values_mut() {
                agent.status = AgentStatus::Stopped;
                agent.process = None;
            }
            agents.clear();
        }

        tracing::info!(count, "Graceful shutdown complete");
        count
    }
```

**Step 3: Run Rust checks**

Run: `cargo clippy --manifest-path src-tauri/Cargo.toml`
Expected: No errors (warnings OK)

Run: `cargo fmt --manifest-path src-tauri/Cargo.toml`
Expected: Formatted

---

## Task 2: Add window close handler in lib.rs

**Files:**
- Modify: `src-tauri/src/lib.rs:42-88`

**Step 1: Add Duration import**

At the top of the file, add to imports:

```rust
use std::time::Duration;
```

**Step 2: Add on_window_event handler before invoke_handler**

Replace the Tauri builder chain (lines 46-87) with:

```rust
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
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Prevent immediate close
                api.prevent_close();

                let window = window.clone();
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

                    tracing::info!(count, "Agent cleanup complete, closing window");

                    // Now close the window
                    if let Err(e) = window.close() {
                        tracing::error!(error = %e, "Failed to close window");
                    }
                });
            }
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
```

**Step 3: Run Rust checks**

Run: `cargo clippy --manifest-path src-tauri/Cargo.toml`
Expected: No errors

Run: `cargo fmt --manifest-path src-tauri/Cargo.toml`
Expected: Formatted

Run: `cargo build --manifest-path src-tauri/Cargo.toml`
Expected: Compiles successfully

---

## Task 3: Commit the changes

**Step 1: Stage and commit**

```bash
git add src-tauri/src/agents/manager.rs src-tauri/src/lib.rs
git commit -m "$(cat <<'EOF'
✨ Handle process cleanup on app exit

- Add graceful_shutdown() method to AgentManager
  - Sends SIGTERM to all running agents
  - Waits up to 3 seconds for graceful exit
  - Force kills (SIGKILL) remaining processes
  - Clears all agent resources
- Add on_window_event handler in lib.rs
  - Intercepts window close request
  - Runs async cleanup before allowing close
- Cross-platform: Unix uses libc signals, Windows uses child.kill()

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Add `graceful_shutdown()` to AgentManager | `src-tauri/src/agents/manager.rs` |
| 2 | Add window close handler | `src-tauri/src/lib.rs` |
| 3 | Commit with gitmoji | N/A |
