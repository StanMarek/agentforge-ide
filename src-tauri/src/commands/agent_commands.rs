//! Tauri commands for agent operations.

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::agents::{AgentConfig, AgentStatus};
use crate::state::AppState;

/// Response for agent spawn operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct SpawnResponse {
    pub id: Uuid,
    pub name: String,
}

/// Information about an agent.
#[derive(Debug, Serialize, Deserialize)]
pub struct AgentInfo {
    pub id: Uuid,
    pub name: String,
    pub status: AgentStatus,
}

/// Spawn a new agent.
#[tauri::command]
pub async fn spawn_agent(
    state: tauri::State<'_, AppState>,
    name: String,
    config: AgentConfig,
) -> Result<SpawnResponse, String> {
    let id = state
        .agent_manager
        .spawn_agent(name.clone(), config)
        .await
        .map_err(|e| e.to_string())?;

    Ok(SpawnResponse { id, name })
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

/// Send input to an agent.
#[tauri::command]
pub async fn send_agent_input(
    state: tauri::State<'_, AppState>,
    id: Uuid,
    input: String,
) -> Result<(), String> {
    state
        .agent_manager
        .send_input(id, &input)
        .await
        .map_err(|e| e.to_string())
}

/// Resize an agent's terminal.
#[tauri::command]
pub async fn resize_agent_terminal(
    state: tauri::State<'_, AppState>,
    id: Uuid,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    state
        .agent_manager
        .resize(id, cols, rows)
        .await
        .map_err(|e| e.to_string())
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
        .map(|(id, name, status)| AgentInfo { id, name, status })
        .collect())
}
