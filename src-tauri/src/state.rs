//! Application state management.
//!
//! Contains the shared application state that is managed by Tauri.

use std::collections::HashMap;
use std::sync::Arc;

use tokio::sync::RwLock;
use uuid::Uuid;

use crate::agents::{AgentManager, SessionData};
use crate::workspace::WorkspaceInfo;

/// The application state shared across all Tauri commands.
pub struct AppState {
    /// Manager for agent lifecycle operations.
    pub agent_manager: AgentManager,
    /// Persisted session data for saving/restoring orchestration sessions.
    pub sessions: Arc<RwLock<HashMap<Uuid, SessionData>>>,
    /// The currently active workspace.
    pub active_workspace: Arc<RwLock<Option<WorkspaceInfo>>>,
}

// Manual Debug impl since AgentManager doesn't implement Debug
impl std::fmt::Debug for AppState {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AppState")
            .field("agent_manager", &self.agent_manager)
            .field("sessions", &"Arc<RwLock<HashMap<...>>>")
            .field("active_workspace", &"Arc<RwLock<Option<...>>>")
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
            sessions: Arc::new(RwLock::new(HashMap::new())),
            active_workspace: Arc::new(RwLock::new(None)),
        }
    }

    /// Get or create a session by ID.
    pub async fn get_session(&self, id: Uuid) -> Option<SessionData> {
        let sessions = self.sessions.read().await;
        sessions.get(&id).cloned()
    }

    /// Save a session.
    pub async fn save_session(&self, session: SessionData) {
        let mut sessions = self.sessions.write().await;
        sessions.insert(session.id, session);
    }

    /// Remove a session by ID.
    pub async fn remove_session(&self, id: Uuid) -> Option<SessionData> {
        let mut sessions = self.sessions.write().await;
        sessions.remove(&id)
    }

    /// List all sessions.
    pub async fn list_sessions(&self) -> Vec<SessionData> {
        let sessions = self.sessions.read().await;
        sessions.values().cloned().collect()
    }

    /// Set the active workspace.
    pub async fn set_workspace(&self, workspace: WorkspaceInfo) {
        let mut active = self.active_workspace.write().await;
        *active = Some(workspace);
    }

    /// Get the active workspace.
    pub async fn get_workspace(&self) -> Option<WorkspaceInfo> {
        let active = self.active_workspace.read().await;
        active.clone()
    }

    /// Clear the active workspace.
    pub async fn clear_workspace(&self) {
        let mut active = self.active_workspace.write().await;
        *active = None;
    }
}
