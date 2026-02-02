//! Agent lifecycle management.
//!
//! Handles spawning, stopping, and I/O routing for Claude Code agents.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;

use chrono::{DateTime, Utc};
use portable_pty::MasterPty;
use thiserror::Error;
use tokio::process::Child;
use tokio::sync::{Mutex, RwLock};
use uuid::Uuid;

use super::session::Session;

/// Errors that can occur during agent operations.
#[derive(Debug, Error)]
pub enum AgentError {
    #[error("Agent not found: {0}")]
    NotFound(Uuid),

    #[error("Failed to spawn agent: {0}")]
    SpawnFailed(String),

    #[error("PTY error: {0}")]
    PtyError(String),

    #[error("I/O error: {0}")]
    IoError(#[from] std::io::Error),
}

/// Status of an agent instance.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AgentStatus {
    /// Agent is ready but not actively processing.
    Idle,
    /// Agent is starting up.
    Starting,
    /// Agent is running and ready.
    Running,
    /// Agent is actively processing a request.
    Busy,
    /// Agent is stopping.
    Stopping,
    /// Agent has stopped.
    Stopped,
    /// Agent encountered an error.
    Error(String),
}

/// Thread-safe wrapper for PTY master handle.
///
/// MasterPty is Send but not Sync, so we wrap it in a Mutex
/// to allow safe concurrent access from multiple async tasks.
pub struct PtyHandle {
    inner: Mutex<Box<dyn MasterPty + Send>>,
}

impl PtyHandle {
    /// Create a new PTY handle wrapper.
    pub fn new(pty: Box<dyn MasterPty + Send>) -> Self {
        Self {
            inner: Mutex::new(pty),
        }
    }

    /// Get access to the underlying PTY master.
    pub async fn lock(&self) -> tokio::sync::MutexGuard<'_, Box<dyn MasterPty + Send>> {
        self.inner.lock().await
    }
}

impl std::fmt::Debug for PtyHandle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PtyHandle").finish_non_exhaustive()
    }
}

/// Handle to a running agent.
#[derive(Debug)]
pub struct AgentHandle {
    /// Unique identifier for this agent.
    pub id: Uuid,
    /// Human-readable name.
    pub name: String,
    /// Current status.
    pub status: AgentStatus,
    /// Associated session for persistence.
    pub session: Session,
    /// The agent's process handle.
    pub process: Option<Child>,
    /// PTY master handle for I/O (wrapped for thread safety).
    pub pty_master: Option<Arc<PtyHandle>>,
    /// Claude Code session ID for --resume functionality.
    pub claude_session_id: Option<String>,
    /// Path to the agent's assigned worktree.
    pub worktree_path: Option<PathBuf>,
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
    /// Custom system prompt to prepend.
    pub system_prompt: Option<String>,
    /// Environment variables to set.
    #[serde(default)]
    pub env: HashMap<String, String>,
    /// Initial terminal size (cols, rows).
    #[serde(default = "default_terminal_size")]
    pub terminal_size: (u16, u16),
}

fn default_terminal_size() -> (u16, u16) {
    (120, 40)
}

impl Default for AgentConfig {
    fn default() -> Self {
        Self {
            working_dir: PathBuf::from("."),
            model: None,
            max_turns: None,
            allowed_tools: Vec::new(),
            system_prompt: None,
            env: HashMap::new(),
            terminal_size: default_terminal_size(),
        }
    }
}

/// Manages all active agent instances.
pub struct AgentManager {
    agents: Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
}

// Manual Debug impl since AgentHandle contains non-Debug types
impl std::fmt::Debug for AgentManager {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AgentManager")
            .field("agents", &"Arc<RwLock<HashMap<...>>>")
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
        }
    }

    /// Spawn a new agent with the given name and configuration.
    pub async fn spawn_agent(&self, name: String, config: AgentConfig) -> Result<Uuid, AgentError> {
        let id = Uuid::new_v4();
        let session = Session::new(id, name.clone());

        let handle = AgentHandle {
            id,
            name,
            status: AgentStatus::Starting,
            session,
            process: None,
            pty_master: None,
            claude_session_id: None,
            worktree_path: None,
            created_at: Utc::now(),
            config,
        };

        {
            let mut agents = self.agents.write().await;
            agents.insert(id, handle);
        }

        // TODO: Implement PTY spawning with portable-pty
        // For now, just mark as idle (ready but not processing)
        {
            let mut agents = self.agents.write().await;
            if let Some(agent) = agents.get_mut(&id) {
                agent.status = AgentStatus::Idle;
            }
        }

        tracing::info!(agent_id = %id, "Agent spawned");
        Ok(id)
    }

    /// Stop an agent by ID.
    pub async fn stop_agent(&self, id: Uuid) -> Result<(), AgentError> {
        let mut agents = self.agents.write().await;
        let agent = agents.get_mut(&id).ok_or(AgentError::NotFound(id))?;

        agent.status = AgentStatus::Stopping;

        // TODO: Send SIGTERM to PTY process

        agent.status = AgentStatus::Stopped;
        tracing::info!(agent_id = %id, "Agent stopped");

        Ok(())
    }

    /// Send input to an agent's PTY.
    pub async fn send_input(&self, id: Uuid, _input: &str) -> Result<(), AgentError> {
        let agents = self.agents.read().await;
        let _agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;

        // TODO: Write to PTY master

        Ok(())
    }

    /// Resize an agent's terminal.
    pub async fn resize(&self, id: Uuid, _cols: u16, _rows: u16) -> Result<(), AgentError> {
        let agents = self.agents.read().await;
        let _agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;

        // TODO: Resize PTY

        Ok(())
    }

    /// Get the status of an agent.
    pub async fn get_status(&self, id: Uuid) -> Result<AgentStatus, AgentError> {
        let agents = self.agents.read().await;
        let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;
        Ok(agent.status.clone())
    }

    /// List all agents.
    pub async fn list_agents(&self) -> Vec<(Uuid, String, AgentStatus)> {
        let agents = self.agents.read().await;
        agents
            .values()
            .map(|a| (a.id, a.name.clone(), a.status.clone()))
            .collect()
    }

    /// Get a reference to the agents map for external access.
    pub fn agents(&self) -> Arc<RwLock<HashMap<Uuid, AgentHandle>>> {
        Arc::clone(&self.agents)
    }
}
