//! Session persistence for agents.
//!
//! Handles saving and restoring agent sessions.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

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
