//! Workspace and worktree type definitions.
//!
//! Contains data structures for workspace state management.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Information about the active workspace.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceInfo {
    /// Root path of the workspace (main repository).
    pub root_path: PathBuf,
    /// All worktrees in this workspace.
    pub worktrees: Vec<WorktreeState>,
}

/// State information for a git worktree.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorktreeState {
    /// Human-readable name for this worktree.
    pub name: String,
    /// Path to the worktree directory.
    pub path: PathBuf,
    /// Git branch checked out in this worktree.
    pub branch: String,
    /// Agent currently assigned to this worktree, if any.
    pub agent_id: Option<Uuid>,
}

impl WorkspaceInfo {
    /// Create a new workspace info with the given root path.
    pub fn new(root_path: PathBuf) -> Self {
        Self {
            root_path,
            worktrees: Vec::new(),
        }
    }

    /// Add a worktree to the workspace.
    pub fn add_worktree(&mut self, worktree: WorktreeState) {
        self.worktrees.push(worktree);
    }

    /// Find a worktree by agent ID.
    pub fn find_by_agent(&self, agent_id: Uuid) -> Option<&WorktreeState> {
        self.worktrees.iter().find(|w| w.agent_id == Some(agent_id))
    }

    /// Find a worktree by path.
    pub fn find_by_path(&self, path: &PathBuf) -> Option<&WorktreeState> {
        self.worktrees.iter().find(|w| &w.path == path)
    }
}

impl WorktreeState {
    /// Create a new worktree state.
    pub fn new(name: String, path: PathBuf, branch: String) -> Self {
        Self {
            name,
            path,
            branch,
            agent_id: None,
        }
    }

    /// Assign an agent to this worktree.
    pub fn assign_agent(&mut self, agent_id: Uuid) {
        self.agent_id = Some(agent_id);
    }

    /// Unassign the agent from this worktree.
    pub fn unassign_agent(&mut self) {
        self.agent_id = None;
    }
}
