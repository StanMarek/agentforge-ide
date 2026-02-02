//! Tauri commands for agent operations.

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::agents::manager;
use crate::state::{AppState, AgentConfig, AgentStatus};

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
    // Clone name for response before moving it
    let response_name = name.clone();
    
    let id = manager::spawn_agent(&state, name, config)
        .await
        .map_err(|e| e.to_string())?;

    Ok(SpawnResponse { id, name: response_name })
}

/// Stop an agent by ID.
#[tauri::command]
pub async fn stop_agent(state: tauri::State<'_, AppState>, id: Uuid) -> Result<(), String> {
    manager::stop_agent(&state, id)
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
    manager::send_input(&state, id, &input)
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
    manager::resize(&state, id, cols, rows)
        .await
        .map_err(|e| e.to_string())
}

/// Get the status of an agent.
#[tauri::command]
pub async fn get_agent_status(
    state: tauri::State<'_, AppState>,
    id: Uuid,
) -> Result<AgentStatus, String> {
    manager::get_status(&state, id)
        .await
        .map_err(|e| e.to_string())
}

/// List all agents.
#[tauri::command]
pub async fn list_agents(state: tauri::State<'_, AppState>) -> Result<Vec<AgentInfo>, String> {
    let agents = manager::list_agents(&state).await;
    Ok(agents
        .into_iter()
        .map(|(id, name, status)| AgentInfo { id, name, status })
        .collect())
}