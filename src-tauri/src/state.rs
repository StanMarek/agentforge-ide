//! Application state management.
//!
//! Contains the shared application state that is managed by Tauri.

use crate::agents::AgentManager;

/// The application state shared across all Tauri commands.
#[derive(Debug)]
pub struct AppState {
    /// Manager for agent lifecycle operations.
    pub agent_manager: AgentManager,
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
        }
    }
}
