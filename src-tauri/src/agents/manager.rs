//! Agent lifecycle management.
//!
//! Handles spawning, stopping, and I/O routing for Claude Code agents.



use thiserror::Error;
use uuid::Uuid;
use chrono::Utc;

// Use types from state
use crate::state::{AppState, AgentStatus, AgentConfig, AgentHandle, SessionData};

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

/// Spawn a new agent with the given name and configuration.
pub async fn spawn_agent(
    state: &AppState,
    name: String,
    config: AgentConfig,
) -> Result<Uuid, AgentError> {
    let id = Uuid::new_v4();
    let session_id = Uuid::new_v4(); // Or use same ID? Usually separate.
    
    // Create Session Data
    let session = SessionData {
        id: session_id,
        name: name.clone(),
        created_at: Utc::now(),
        last_active: Utc::now(),
        working_dir: Some(config.working_dir.clone()),
        task: None,
        tags: Vec::new(),
    };

    // Create Agent Handle
    let handle = AgentHandle {
        id,
        name: name.clone(),
        status: AgentStatus::Starting,
        pty_pair: None, // TODO: Initialize PTY
        process: None,  // TODO: Initialize Process
        session_id,
        worktree_path: None,
        created_at: Utc::now(),
        config,
    };

    // Store in State
    {
        let mut agents = state.agents.write().await;
        agents.insert(id, handle);
    }
    
    {
        let mut sessions = state.sessions.write().await;
        sessions.insert(session_id, session);
    }

    // TODO: Implement PTY spawning with portable-pty
    // For now, just mark as running
    {
        let mut agents = state.agents.write().await;
        if let Some(agent) = agents.get_mut(&id) {
            agent.status = AgentStatus::Running;
        }
    }

    tracing::info!(agent_id = %id, "Agent spawned");
    Ok(id)
}

/// Stop an agent by ID.
pub async fn stop_agent(state: &AppState, id: Uuid) -> Result<(), AgentError> {
    let mut agents = state.agents.write().await;
    let agent = agents.get_mut(&id).ok_or(AgentError::NotFound(id))?;

    agent.status = AgentStatus::Stopping;

    // TODO: Send SIGTERM to PTY process
    // if let Some(process) = &mut agent.process { ... }

    agent.status = AgentStatus::Stopped;
    tracing::info!(agent_id = %id, "Agent stopped");

    Ok(())
}

/// Send input to an agent's PTY.
pub async fn send_input(state: &AppState, id: Uuid, _input: &str) -> Result<(), AgentError> {
    let agents = state.agents.read().await;
    let _agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;

    // TODO: Write to PTY master
    // if let Some(pty) = &agent.pty_pair { ... }

    Ok(())
}

/// Resize an agent's terminal.
pub async fn resize(state: &AppState, id: Uuid, _cols: u16, _rows: u16) -> Result<(), AgentError> {
    let agents = state.agents.read().await;
    let _agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;

    // TODO: Resize PTY
    // if let Some(pty) = &agent.pty_pair { ... }

    Ok(())
}

/// Get the status of an agent.
pub async fn get_status(state: &AppState, id: Uuid) -> Result<AgentStatus, AgentError> {
    let agents = state.agents.read().await;
    let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;
    Ok(agent.status.clone())
}

/// List all agents.
pub async fn list_agents(state: &AppState) -> Vec<(Uuid, String, AgentStatus)> {
    let agents = state.agents.read().await;
    agents
        .values()
        .map(|a| (a.id, a.name.clone(), a.status.clone()))
        .collect()
}