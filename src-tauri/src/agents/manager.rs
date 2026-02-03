//! Agent lifecycle management.
//!
//! Handles spawning, stopping, and tracking Claude Code agents in external Ghostty terminals.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};

use chrono::{DateTime, Utc};
use thiserror::Error;
use tokio::process::Command;
use tokio::sync::RwLock;
use uuid::Uuid;

/// Event payload for agent spawned.
#[derive(Clone, Debug, serde::Serialize)]
pub struct AgentSpawnedPayload {
    pub agent_id: Uuid,
    pub name: String,
    pub worktree_id: Option<Uuid>,
}

/// Event payload for agent stopped.
#[derive(Clone, Debug, serde::Serialize)]
pub struct AgentStoppedPayload {
    pub agent_id: Uuid,
}

/// Errors that can occur during agent operations.
#[derive(Debug, Error)]
pub enum AgentError {
    #[error("Agent not found: {0}")]
    NotFound(Uuid),

    #[error("Failed to spawn agent: {0}")]
    SpawnFailed(String),

    #[error("Ghostty not found - please install Ghostty terminal")]
    GhosttyNotFound,

    #[error("Claude Code not found - please install Claude Code CLI")]
    ClaudeCodeNotFound,

    #[error("I/O error: {0}")]
    IoError(#[from] std::io::Error),
}

/// Status of an agent instance.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AgentStatus {
    /// Agent is ready but not actively processing.
    Idle,
    /// Agent is starting up (Ghostty window spawning).
    Starting,
    /// Agent is running in an external Ghostty window.
    Running,
    /// Agent is stopping.
    Stopping,
    /// Agent has stopped.
    Stopped,
    /// Agent encountered an error.
    Error(String),
}

/// Handle to a running agent in an external terminal.
#[derive(Debug, Clone)]
pub struct AgentHandle {
    /// Unique identifier for this agent.
    pub id: Uuid,
    /// Human-readable name.
    pub name: String,
    /// Current status.
    pub status: AgentStatus,
    /// Associated worktree ID.
    pub worktree_id: Option<Uuid>,
    /// Worktree path where the agent is running.
    pub worktree_path: PathBuf,
    /// Process ID of the Ghostty window (if available).
    pub ghostty_pid: Option<u32>,
    /// Claude Code session ID for --resume functionality.
    pub claude_session_id: Option<String>,
    /// When this agent was created.
    pub created_at: DateTime<Utc>,
    /// Configuration used to spawn this agent.
    pub config: AgentConfig,
}

/// Configuration for spawning a new agent.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AgentConfig {
    /// Working directory for the agent.
    pub working_dir: PathBuf,
    /// Claude model to use ("sonnet", "opus", "haiku").
    pub model: Option<String>,
    /// Maximum number of agentic turns before stopping.
    pub max_turns: Option<u32>,
    /// Tools the agent is allowed to use.
    #[serde(default)]
    pub allowed_tools: Vec<String>,
    /// Initial task/prompt to give to Claude Code.
    pub task: Option<String>,
    /// Claude session ID to resume from.
    pub resume_session_id: Option<String>,
    /// Environment variables to set.
    #[serde(default)]
    pub env: HashMap<String, String>,
}

impl Default for AgentConfig {
    fn default() -> Self {
        Self {
            working_dir: PathBuf::from("."),
            model: None,
            max_turns: None,
            allowed_tools: Vec::new(),
            task: None,
            resume_session_id: None,
            env: HashMap::new(),
        }
    }
}

/// Manages all active agent instances.
pub struct AgentManager {
    agents: Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
    app_handle: Arc<RwLock<Option<tauri::AppHandle>>>,
}

// Manual Debug impl
impl std::fmt::Debug for AgentManager {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AgentManager")
            .field("agents", &"Arc<RwLock<HashMap<...>>>")
            .field("app_handle", &"Arc<RwLock<Option<AppHandle>>>")
            .finish()
    }
}

impl Default for AgentManager {
    fn default() -> Self {
        Self::new()
    }
}

impl AgentManager {
    /// Create a new agent manager.
    pub fn new() -> Self {
        Self {
            agents: Arc::new(RwLock::new(HashMap::new())),
            app_handle: Arc::new(RwLock::new(None)),
        }
    }

    /// Set the Tauri app handle for event emission.
    pub async fn set_app_handle(&self, handle: tauri::AppHandle) {
        let mut app_handle = self.app_handle.write().await;
        *app_handle = Some(handle);
    }

    /// Check if Ghostty is available on the system.
    pub async fn check_ghostty_available() -> Result<(), AgentError> {
        // On macOS, check for the app bundle
        #[cfg(target_os = "macos")]
        {
            let output = Command::new("mdfind")
                .args(["kMDItemCFBundleIdentifier", "=", "com.mitchellh.ghostty"])
                .output()
                .await
                .map_err(|e| AgentError::SpawnFailed(e.to_string()))?;

            if output.status.success() && !output.stdout.is_empty() {
                return Ok(());
            }

            // Fallback: check common paths
            let common_paths = [
                "/Applications/Ghostty.app",
                "~/Applications/Ghostty.app",
            ];
            for path in common_paths {
                let expanded = shellexpand::tilde(path);
                if std::path::Path::new(expanded.as_ref()).exists() {
                    return Ok(());
                }
            }

            return Err(AgentError::GhosttyNotFound);
        }

        // On other platforms, check PATH
        #[cfg(not(target_os = "macos"))]
        {
            let output = Command::new("which")
                .arg("ghostty")
                .output()
                .await
                .map_err(|e| AgentError::SpawnFailed(e.to_string()))?;

            if !output.status.success() {
                return Err(AgentError::GhosttyNotFound);
            }
            Ok(())
        }
    }

    /// Check if Claude Code CLI is available on the system.
    pub async fn check_claude_available() -> Result<(), AgentError> {
        let output = Command::new("which")
            .arg("claude")
            .output()
            .await
            .map_err(|e| AgentError::SpawnFailed(e.to_string()))?;

        if !output.status.success() {
            return Err(AgentError::ClaudeCodeNotFound);
        }
        Ok(())
    }

    /// Spawn a new agent in a Ghostty window.
    ///
    /// This opens a new Ghostty terminal window and runs Claude Code inside it.
    pub async fn spawn_agent_in_ghostty(
        &self,
        name: String,
        worktree_id: Option<Uuid>,
        config: AgentConfig,
    ) -> Result<Uuid, AgentError> {
        // Verify Ghostty and Claude are available
        Self::check_ghostty_available().await?;
        Self::check_claude_available().await?;

        let id = Uuid::new_v4();
        let worktree_path = config.working_dir.clone();

        // Build Claude Code command arguments
        let claude_args = Self::build_claude_args(&config);

        // Build the full command to run in Ghostty
        // Format: cd /path && claude [args]; exec $SHELL
        // The `exec $SHELL` keeps the terminal open after Claude exits
        let full_command = format!(
            "cd {} && claude {}; exec $SHELL",
            shell_escape::escape(worktree_path.display().to_string().into()),
            claude_args
        );

        tracing::info!(
            agent_id = %id,
            name = %name,
            command = %full_command,
            "Spawning agent in Ghostty"
        );

        // Spawn Ghostty with the command
        // On macOS, use `open -na Ghostty.app` since the CLI doesn't support terminal mode
        #[cfg(target_os = "macos")]
        let child = Command::new("open")
            .args(["-na", "Ghostty.app", "--args", "-e", "sh", "-c", &full_command])
            .spawn()
            .map_err(|e| AgentError::SpawnFailed(format!("Failed to spawn Ghostty: {e}")))?;

        // On other platforms, use the ghostty CLI directly
        #[cfg(not(target_os = "macos"))]
        let child = Command::new("ghostty")
            .arg("-e")
            .arg("sh")
            .arg("-c")
            .arg(&full_command)
            .spawn()
            .map_err(|e| AgentError::SpawnFailed(format!("Failed to spawn Ghostty: {e}")))?;

        let ghostty_pid = child.id();

        let handle = AgentHandle {
            id,
            name: name.clone(),
            status: AgentStatus::Running,
            worktree_id,
            worktree_path: worktree_path.clone(),
            ghostty_pid,
            claude_session_id: config.resume_session_id.clone(),
            created_at: Utc::now(),
            config,
        };

        {
            let mut agents = self.agents.write().await;
            agents.insert(id, handle);
        }

        // Emit agent:spawned event
        {
            let handle_guard = self.app_handle.read().await;
            if let Some(ref handle) = *handle_guard {
                use tauri::Emitter;
                if let Err(e) = handle.emit(
                    "agent:spawned",
                    AgentSpawnedPayload {
                        agent_id: id,
                        name: name.clone(),
                        worktree_id,
                    },
                ) {
                    tracing::warn!(agent_id = %id, error = %e, "Failed to emit agent:spawned event");
                }
            }
        }

        tracing::info!(
            agent_id = %id,
            name = %name,
            ghostty_pid = ?ghostty_pid,
            "Agent spawned in Ghostty"
        );

        Ok(id)
    }

    /// Build Claude Code command arguments from config.
    fn build_claude_args(config: &AgentConfig) -> String {
        let mut args = Vec::new();

        // Model selection
        if let Some(ref model) = config.model {
            args.push(format!("--model {model}"));
        }

        // Max turns
        if let Some(max_turns) = config.max_turns {
            args.push(format!("--max-turns {max_turns}"));
        }

        // Allowed tools
        for tool in &config.allowed_tools {
            args.push(format!("--allowedTools {tool}"));
        }

        // Resume from session
        if let Some(ref session_id) = config.resume_session_id {
            args.push(format!("--resume {session_id}"));
        }

        // Task/prompt (must be last as it's positional)
        if let Some(ref task) = config.task {
            // Escape the task for shell
            let escaped_task = shell_escape::escape(task.clone().into());
            args.push(format!("-p {escaped_task}"));
        }

        args.join(" ")
    }

    /// Stop an agent by ID.
    ///
    /// This sends SIGTERM to the Ghostty window process.
    pub async fn stop_agent(&self, id: Uuid) -> Result<(), AgentError> {
        let mut agents = self.agents.write().await;
        let agent = agents.get_mut(&id).ok_or(AgentError::NotFound(id))?;

        agent.status = AgentStatus::Stopping;

        // Send termination signal to Ghostty process
        if let Some(pid) = agent.ghostty_pid {
            #[cfg(unix)]
            {
                if let Ok(pid_t) = libc::pid_t::try_from(pid) {
                    // SAFETY: We're sending a standard signal to a process we own
                    #[allow(unsafe_code)]
                    let result = unsafe { libc::kill(pid_t, libc::SIGTERM) };
                    if result == 0 {
                        tracing::debug!(agent_id = %id, pid = pid, "Sent SIGTERM to Ghostty process");
                    } else {
                        let err = std::io::Error::last_os_error();
                        tracing::warn!(agent_id = %id, pid = pid, error = %err, "SIGTERM failed");
                    }
                }
            }

            #[cfg(windows)]
            {
                // On Windows, use taskkill
                if let Err(e) = Command::new("taskkill")
                    .args(["/PID", &pid.to_string(), "/T"])
                    .output()
                    .await
                {
                    tracing::warn!(agent_id = %id, pid = pid, error = %e, "Failed to kill Ghostty process");
                }
            }
        }

        agent.status = AgentStatus::Stopped;
        tracing::info!(agent_id = %id, "Agent stopped");

        // Emit stopped event
        {
            drop(agents); // Release the lock before emitting
            let handle_guard = self.app_handle.read().await;
            if let Some(ref handle) = *handle_guard {
                use tauri::Emitter;
                if let Err(e) = handle.emit("agent:stopped", AgentStoppedPayload { agent_id: id }) {
                    tracing::error!(agent_id = %id, error = %e, "Failed to emit agent:stopped event");
                }
            }
        }

        Ok(())
    }

    /// Stop all running agents.
    pub async fn stop_all_agents(&self) -> Vec<Result<Uuid, AgentError>> {
        let agent_ids: Vec<Uuid> = {
            let agents = self.agents.read().await;
            agents
                .values()
                .filter(|a| !matches!(a.status, AgentStatus::Stopped | AgentStatus::Stopping))
                .map(|a| a.id)
                .collect()
        };

        let mut results = Vec::with_capacity(agent_ids.len());

        for id in agent_ids {
            match self.stop_agent(id).await {
                Ok(()) => {
                    tracing::debug!(agent_id = %id, "Agent stopped during bulk stop");
                    results.push(Ok(id));
                }
                Err(e) => {
                    tracing::warn!(agent_id = %id, error = %e, "Failed to stop agent during bulk stop");
                    results.push(Err(e));
                }
            }
        }

        tracing::info!(
            total = results.len(),
            succeeded = results.iter().filter(|r| r.is_ok()).count(),
            "Bulk agent stop completed"
        );

        results
    }

    /// Graceful shutdown of all agents with timeout and force kill.
    pub async fn graceful_shutdown(&self, timeout: Duration) -> usize {
        tracing::info!("Starting graceful shutdown of all agents");

        let agent_pids: Vec<(Uuid, Option<u32>)> = {
            let mut agents = self.agents.write().await;
            agents
                .values_mut()
                .filter(|a| !matches!(a.status, AgentStatus::Stopped))
                .map(|agent| {
                    agent.status = AgentStatus::Stopping;

                    // Send SIGTERM
                    let pid = agent.ghostty_pid;
                    #[cfg(unix)]
                    if let Some(p) = pid
                        && let Ok(pid_t) = libc::pid_t::try_from(p)
                    {
                        #[allow(unsafe_code)]
                        let result = unsafe { libc::kill(pid_t, libc::SIGTERM) };
                        if result == 0 {
                            tracing::debug!(agent_id = %agent.id, pid = p, "Sent SIGTERM");
                        }
                    }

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

        // Wait for processes to exit
        let start = Instant::now();
        let poll_interval = Duration::from_millis(100);

        while start.elapsed() < timeout {
            let mut all_exited = true;

            for (_id, pid) in &agent_pids {
                if let Some(p) = pid {
                    #[cfg(unix)]
                    {
                        if let Ok(pid_t) = libc::pid_t::try_from(*p) {
                            // Check if process still exists
                            #[allow(unsafe_code)]
                            let result = unsafe { libc::kill(pid_t, 0) };
                            if result == 0 {
                                all_exited = false;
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

        // Force kill any remaining processes
        #[cfg(unix)]
        for (_id, pid) in &agent_pids {
            if let Some(p) = pid
                && let Ok(pid_t) = libc::pid_t::try_from(*p)
            {
                // Check if still running
                #[allow(unsafe_code)]
                let check_result = unsafe { libc::kill(pid_t, 0) };
                if check_result == 0 {
                    // Still running, force kill
                    #[allow(unsafe_code)]
                    unsafe {
                        libc::kill(pid_t, libc::SIGKILL);
                    }
                    tracing::warn!(pid = p, "Force killed agent with SIGKILL");
                }
            }
        }

        // Mark all as stopped and clear
        {
            let mut agents = self.agents.write().await;
            for agent in agents.values_mut() {
                agent.status = AgentStatus::Stopped;
            }
            agents.clear();
        }

        tracing::info!(count, "Graceful shutdown complete");
        count
    }

    /// Get the status of an agent.
    pub async fn get_status(&self, id: Uuid) -> Result<AgentStatus, AgentError> {
        let agents = self.agents.read().await;
        let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;
        Ok(agent.status.clone())
    }

    /// Get an agent by ID.
    pub async fn get_agent(&self, id: Uuid) -> Result<AgentHandle, AgentError> {
        let agents = self.agents.read().await;
        agents.get(&id).cloned().ok_or(AgentError::NotFound(id))
    }

    /// List all agents.
    pub async fn list_agents(&self) -> Vec<(Uuid, String, AgentStatus, Option<Uuid>)> {
        let agents = self.agents.read().await;
        agents
            .values()
            .map(|a| (a.id, a.name.clone(), a.status.clone(), a.worktree_id))
            .collect()
    }

    /// Update an agent's Claude session ID (for resume functionality).
    pub async fn set_claude_session_id(
        &self,
        id: Uuid,
        session_id: String,
    ) -> Result<(), AgentError> {
        let mut agents = self.agents.write().await;
        let agent = agents.get_mut(&id).ok_or(AgentError::NotFound(id))?;
        agent.claude_session_id = Some(session_id);
        Ok(())
    }

    /// Remove an agent from the manager.
    pub async fn remove_agent(&self, id: Uuid) -> Option<AgentHandle> {
        let mut agents = self.agents.write().await;
        agents.remove(&id)
    }
}
