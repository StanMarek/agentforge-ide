//! Session persistence for agents.
//!
//! Handles saving and restoring agent sessions.

use std::path::PathBuf;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::manager::AgentConfig;

/// Represents a persistent agent session.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    /// Unique identifier matching the agent.
    pub id: Uuid,
    /// Agent name.
    pub name: String,
    /// When the session was created.
    pub created_at: DateTime<Utc>,
    /// When the session was last active.
    pub last_active: DateTime<Utc>,
    /// Working directory for this session.
    pub working_dir: Option<String>,
    /// Session metadata.
    #[serde(default)]
    pub metadata: SessionMetadata,
}

/// Additional session metadata.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SessionMetadata {
    /// Task description if any.
    pub task: Option<String>,
    /// Git branch being worked on.
    pub branch: Option<String>,
    /// Custom tags.
    #[serde(default)]
    pub tags: Vec<String>,
}

/// App-level session data for persistence across restarts.
///
/// This represents a complete orchestration session that can be
/// saved and restored, containing multiple agents working together.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionData {
    /// Unique identifier for this session.
    pub id: Uuid,
    /// Human-readable session name.
    pub name: String,
    /// Snapshots of all agents in this session.
    pub agents: Vec<AgentSnapshot>,
    /// When the session was created.
    pub created_at: DateTime<Utc>,
    /// When the session was last updated.
    pub updated_at: DateTime<Utc>,
}

/// Snapshot of agent state for serialization.
///
/// Contains all information needed to restore an agent,
/// including its Claude Code session ID for resumption.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentSnapshot {
    /// The agent's unique identifier.
    pub agent_id: Uuid,
    /// Human-readable agent name.
    pub name: String,
    /// Claude Code session ID for resumption via --resume flag.
    pub claude_session_id: Option<String>,
    /// Path to the agent's worktree, if any.
    pub worktree_path: Option<PathBuf>,
    /// Configuration used to spawn this agent.
    pub config: AgentConfig,
}

impl SessionData {
    /// Create a new session with the given name.
    pub fn new(name: String) -> Self {
        let now = Utc::now();
        Self {
            id: Uuid::new_v4(),
            name,
            agents: Vec::new(),
            created_at: now,
            updated_at: now,
        }
    }

    /// Add an agent snapshot to the session.
    pub fn add_agent(&mut self, snapshot: AgentSnapshot) {
        self.agents.push(snapshot);
        self.updated_at = Utc::now();
    }

    /// Remove an agent snapshot by ID.
    pub fn remove_agent(&mut self, agent_id: Uuid) -> Option<AgentSnapshot> {
        if let Some(pos) = self.agents.iter().position(|a| a.agent_id == agent_id) {
            self.updated_at = Utc::now();
            Some(self.agents.remove(pos))
        } else {
            None
        }
    }

    /// Update the timestamp.
    pub fn touch(&mut self) {
        self.updated_at = Utc::now();
    }
}

impl AgentSnapshot {
    /// Create a new agent snapshot.
    pub fn new(agent_id: Uuid, name: String, config: AgentConfig) -> Self {
        Self {
            agent_id,
            name,
            claude_session_id: None,
            worktree_path: None,
            config,
        }
    }
}

impl Session {
    /// Create a new session.
    pub fn new(id: Uuid, name: String) -> Self {
        let now = Utc::now();
        Self {
            id,
            name,
            created_at: now,
            last_active: now,
            working_dir: None,
            metadata: SessionMetadata::default(),
        }
    }

    /// Update the last active timestamp.
    pub fn touch(&mut self) {
        self.last_active = Utc::now();
    }

    /// Set the working directory.
    pub fn set_working_dir(&mut self, dir: String) {
        self.working_dir = Some(dir);
    }

    /// Set the task description.
    pub fn set_task(&mut self, task: String) {
        self.metadata.task = Some(task);
    }

    /// Set the git branch.
    pub fn set_branch(&mut self, branch: String) {
        self.metadata.branch = Some(branch);
    }
}
