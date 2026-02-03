//! Application state management.
//!
//! Contains the shared application state that is managed by Tauri.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;
use uuid::Uuid;

use crate::agents::AgentManager;

/// The application state shared across all Tauri commands.
pub struct AppState {
    /// Manager for agent lifecycle operations.
    pub agent_manager: AgentManager,
    /// The currently open project (one project per window).
    pub project: Arc<RwLock<Option<Project>>>,
    /// Managed worktrees for the current project.
    pub worktrees: Arc<RwLock<HashMap<Uuid, ManagedWorktree>>>,
}

// Manual Debug impl since AgentManager doesn't implement Debug
impl std::fmt::Debug for AppState {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AppState")
            .field("agent_manager", &self.agent_manager)
            .field("project", &"Arc<RwLock<Option<Project>>>")
            .field("worktrees", &"Arc<RwLock<HashMap<...>>>")
            .finish()
    }
}

impl Default for AppState {
    fn default() -> Self {
        Self::new()
    }
}

impl AppState {
    /// Create a new application state.
    pub fn new() -> Self {
        Self {
            agent_manager: AgentManager::new(),
            project: Arc::new(RwLock::new(None)),
            worktrees: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    /// Set the active project.
    pub async fn set_project(&self, project: Project) {
        let mut proj = self.project.write().await;
        *proj = Some(project);
    }

    /// Get the active project.
    pub async fn get_project(&self) -> Option<Project> {
        let proj = self.project.read().await;
        proj.clone()
    }

    /// Clear the active project.
    pub async fn clear_project(&self) {
        let mut proj = self.project.write().await;
        *proj = None;
        // Also clear all worktrees
        let mut worktrees = self.worktrees.write().await;
        worktrees.clear();
    }

    /// Add a managed worktree.
    pub async fn add_worktree(&self, worktree: ManagedWorktree) {
        let mut worktrees = self.worktrees.write().await;
        worktrees.insert(worktree.id, worktree);
    }

    /// Get a managed worktree by ID.
    pub async fn get_worktree(&self, id: Uuid) -> Option<ManagedWorktree> {
        let worktrees = self.worktrees.read().await;
        worktrees.get(&id).cloned()
    }

    /// Update a managed worktree.
    pub async fn update_worktree(&self, worktree: ManagedWorktree) {
        let mut worktrees = self.worktrees.write().await;
        worktrees.insert(worktree.id, worktree);
    }

    /// Remove a managed worktree by ID.
    pub async fn remove_worktree(&self, id: Uuid) -> Option<ManagedWorktree> {
        let mut worktrees = self.worktrees.write().await;
        worktrees.remove(&id)
    }

    /// List all managed worktrees.
    pub async fn list_worktrees(&self) -> Vec<ManagedWorktree> {
        let worktrees = self.worktrees.read().await;
        worktrees.values().cloned().collect()
    }
}

/// A project represents a git repository being managed by AgentForge.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Project {
    /// Unique identifier for this project.
    pub id: Uuid,
    /// Human-readable name (usually the repo directory name).
    pub name: String,
    /// Path to the repository root.
    pub root_path: PathBuf,
    /// Default branch name (e.g., "main" or "master").
    pub default_branch: String,
    /// When this project was opened.
    pub opened_at: DateTime<Utc>,
}

impl Project {
    /// Create a new project.
    pub fn new(name: String, root_path: PathBuf, default_branch: String) -> Self {
        Self {
            id: Uuid::new_v4(),
            name,
            root_path,
            default_branch,
            opened_at: Utc::now(),
        }
    }
}

/// Status of a managed worktree.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum WorktreeStatus {
    /// Worktree exists, no agent running, no uncommitted changes.
    Idle,
    /// Agent is actively running in this worktree.
    AgentRunning,
    /// Agent finished, worktree has uncommitted changes.
    HasChanges,
    /// Changes committed, ready to merge back to base branch.
    ReadyToMerge,
}

/// A managed worktree linked to an agent.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ManagedWorktree {
    /// Unique identifier for this worktree.
    pub id: Uuid,
    /// Human-readable name for the worktree (often matches branch name).
    pub name: String,
    /// Absolute path to the worktree directory.
    pub path: PathBuf,
    /// Branch this worktree is tracking.
    pub branch: String,
    /// Base branch this was created from (for merging back).
    pub base_branch: String,
    /// Current status.
    pub status: WorktreeStatus,
    /// Associated agent ID (if any).
    pub agent_id: Option<Uuid>,
    /// Claude Code session ID for resuming (if any).
    pub claude_session_id: Option<String>,
    /// Optional task/prompt that was given when creating the worktree.
    pub task: Option<String>,
    /// When this worktree was created.
    pub created_at: DateTime<Utc>,
}

impl ManagedWorktree {
    /// Create a new managed worktree.
    pub fn new(
        name: String,
        path: PathBuf,
        branch: String,
        base_branch: String,
        task: Option<String>,
    ) -> Self {
        Self {
            id: Uuid::new_v4(),
            name,
            path,
            branch,
            base_branch,
            status: WorktreeStatus::Idle,
            agent_id: None,
            claude_session_id: None,
            task,
            created_at: Utc::now(),
        }
    }
}
