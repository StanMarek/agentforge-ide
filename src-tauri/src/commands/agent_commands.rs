//! Tauri commands for agent operations.

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::agents::{AgentConfig, AgentStatus};
use crate::state::AppState;

/// Information about an agent.
#[derive(Debug, Serialize, Deserialize)]
pub struct AgentInfo {
    pub id: Uuid,
    pub name: String,
    pub status: AgentStatus,
    pub worktree_id: Option<Uuid>,
}

/// Details about a failed agent stop operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct StopFailure {
    pub agent_id: Uuid,
    pub error: String,
}

/// Response for stop all agents operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct StopAllResponse {
    pub stopped_count: usize,
    pub stopped_ids: Vec<Uuid>,
    pub failed_count: usize,
    pub failures: Vec<StopFailure>,
}

/// Spawn a new agent in Ghostty (standalone, not linked to a worktree).
#[tauri::command]
pub async fn spawn_agent(
    state: tauri::State<'_, AppState>,
    name: String,
    config: AgentConfig,
) -> Result<Uuid, String> {
    let id = state
        .agent_manager
        .spawn_agent_in_ghostty(name, None, config)
        .await
        .map_err(|e| e.to_string())?;

    Ok(id)
}

/// Stop an agent by ID.
#[tauri::command]
pub async fn stop_agent(state: tauri::State<'_, AppState>, id: Uuid) -> Result<(), String> {
    state
        .agent_manager
        .stop_agent(id)
        .await
        .map_err(|e| e.to_string())
}

/// Stop all running agents.
#[tauri::command]
pub async fn stop_all_agents(state: tauri::State<'_, AppState>) -> Result<StopAllResponse, String> {
    let results = state.agent_manager.stop_all_agents().await;

    let mut stopped_ids = Vec::new();
    let mut failures = Vec::new();

    for result in results {
        match result {
            Ok(id) => stopped_ids.push(id),
            Err(e) => {
                let agent_id = match &e {
                    crate::agents::AgentError::NotFound(id) => *id,
                    _ => Uuid::nil(),
                };
                failures.push(StopFailure {
                    agent_id,
                    error: e.to_string(),
                });
            }
        }
    }

    Ok(StopAllResponse {
        stopped_count: stopped_ids.len(),
        stopped_ids,
        failed_count: failures.len(),
        failures,
    })
}

/// Get the status of an agent.
#[tauri::command]
pub async fn get_agent_status(
    state: tauri::State<'_, AppState>,
    id: Uuid,
) -> Result<AgentStatus, String> {
    state
        .agent_manager
        .get_status(id)
        .await
        .map_err(|e| e.to_string())
}

/// List all agents.
#[tauri::command]
pub async fn list_agents(state: tauri::State<'_, AppState>) -> Result<Vec<AgentInfo>, String> {
    let agents = state.agent_manager.list_agents().await;
    Ok(agents
        .into_iter()
        .map(|(id, name, status, worktree_id)| AgentInfo {
            id,
            name,
            status,
            worktree_id,
        })
        .collect())
}
