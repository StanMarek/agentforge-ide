//! Application state management.
//!
//! Contains the shared application state that is managed by Tauri.

use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use serde::{Serialize, Deserialize};
use uuid::Uuid;
use chrono::{DateTime, Utc};
use std::fmt;

/// Status of an agent instance.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AgentStatus {
    Idle,
    Starting,
    Running,
    Busy,
    Stopping,
    Stopped,
    Error(String),
}

/// Configuration for an agent.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentConfig {
    pub working_dir: String,
    #[serde(default)]
    pub env: HashMap<String, String>,
    #[serde(default = "default_terminal_size")]
    pub terminal_size: (u16, u16),
}

fn default_terminal_size() -> (u16, u16) {
    (120, 40)
}

/// Information about a git worktree.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorktreeInfo {
    pub path: String,
    pub branch: String,
    pub bare: bool,
}

/// Information about the active workspace.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceInfo {
    pub root_path: String,
    pub worktrees: Vec<WorktreeInfo>,
}

/// Persistent data for a session.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionData {
    pub id: Uuid,
    pub name: String,
    pub created_at: DateTime<Utc>,
    pub last_active: DateTime<Utc>,
    pub working_dir: Option<String>,
    pub task: Option<String>,
    pub tags: Vec<String>,
}

/// Snapshot of an agent for persistence.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentSnapshot {
    pub id: Uuid,
    pub name: String,
    pub status: AgentStatus,
    pub session_id: Uuid,
    pub config: AgentConfig,
}

/// Handle to a running agent in memory.
pub struct AgentHandle {
    pub id: Uuid,
    pub name: String,
    pub status: AgentStatus,
    /// The PTY master side for writing input and resizing.
    pub pty_pair: Option<Box<dyn portable_pty::MasterPty + Send + Sync>>,
    /// The actual process handle.
    pub process: Option<Box<dyn std::any::Any + Send + Sync>>,
    pub session_id: Uuid,
    pub worktree_path: Option<String>,
    pub created_at: DateTime<Utc>,
    pub config: AgentConfig,
}

impl fmt::Debug for AgentHandle {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("AgentHandle")
            .field("id", &self.id)
            .field("name", &self.name)
            .field("status", &self.status)
            .field("pty_pair", &if self.pty_pair.is_some() { "Some(MasterPty)" } else { "None" })
            .field("process", &if self.process.is_some() { "Some(Process)" } else { "None" })
            .field("session_id", &self.session_id)
            .field("worktree_path", &self.worktree_path)
            .field("created_at", &self.created_at)
            .field("config", &self.config)
            .finish()
    }
}

/// The application state shared across all Tauri commands.
#[derive(Debug)]
pub struct AppState {
    pub agents: Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
    pub sessions: Arc<RwLock<HashMap<Uuid, SessionData>>>,
    pub active_workspace: Arc<RwLock<Option<WorkspaceInfo>>>,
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
            agents: Arc::new(RwLock::new(HashMap::new())),
            sessions: Arc::new(RwLock::new(HashMap::new())),
            active_workspace: Arc::new(RwLock::new(None)),
        }
    }
}
