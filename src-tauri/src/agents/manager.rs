//! Agent lifecycle management.
//!
//! Handles spawning, stopping, and I/O routing for Claude Code agents.

use std::collections::HashMap;
use std::sync::Arc;

use thiserror::Error;
use tokio::sync::RwLock;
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
    /// Agent is starting up.
    Starting,
    /// Agent is running and ready.
    Running,
    /// Agent is stopping.
    Stopping,
    /// Agent has stopped.
    Stopped,
    /// Agent encountered an error.
    Error(String),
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
    // PTY master handle will be added when portable-pty is integrated
}

/// Configuration for spawning a new agent.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AgentConfig {
    /// Working directory for the agent.
    pub working_dir: String,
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

/// Manages all active agent instances.
#[derive(Debug)]
pub struct AgentManager {
    agents: Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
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
    pub async fn spawn_agent(
        &self,
        name: String,
        _config: AgentConfig,
    ) -> Result<Uuid, AgentError> {
        let id = Uuid::new_v4();
        let session = Session::new(id, name.clone());

        let handle = AgentHandle {
            id,
            name,
            status: AgentStatus::Starting,
            session,
        };

        {
            let mut agents = self.agents.write().await;
            agents.insert(id, handle);
        }

        // TODO: Implement PTY spawning with portable-pty
        // For now, just mark as running
        {
            let mut agents = self.agents.write().await;
            if let Some(agent) = agents.get_mut(&id) {
                agent.status = AgentStatus::Running;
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
}
