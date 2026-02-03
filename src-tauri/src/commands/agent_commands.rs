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

/// Details about a failed agent stop operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct StopFailure {
    /// The ID of the agent that failed to stop.
    pub agent_id: Uuid,
    /// The error message describing why the stop failed.
    pub error: String,
}

/// Response for stop all agents operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct StopAllResponse {
    /// Number of agents successfully stopped.
    pub stopped_count: usize,
    /// IDs of agents that were successfully stopped.
    pub stopped_ids: Vec<Uuid>,
    /// Number of agents that failed to stop.
    pub failed_count: usize,
    /// Details about each failure, including agent ID and error message.
    pub failures: Vec<StopFailure>,
}

/// Response for restart agent operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct RestartResponse {
    pub old_id: Uuid,
    pub new_id: Uuid,
}

/// Response for create agent slot operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct CreateSlotResponse {
    pub id: Uuid,
    pub name: String,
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

/// Create an agent slot without spawning the process.
///
/// The slot reserves an ID and adds the agent to the manager.
/// Call `finalize_agent_spawn` to actually spawn the process with correct terminal dimensions.
#[tauri::command]
pub async fn create_agent_slot(
    state: tauri::State<'_, AppState>,
    name: String,
    config: AgentConfig,
) -> Result<CreateSlotResponse, String> {
    let id = state
        .agent_manager
        .create_agent_slot(name.clone(), config)
        .await;

    Ok(CreateSlotResponse { id, name })
}

/// Finalize agent spawn with actual terminal dimensions.
///
/// Called by frontend after terminal component mounts and determines its actual size.
/// This creates the PTY with correct dimensions and spawns the process.
#[tauri::command]
pub async fn finalize_agent_spawn(
    state: tauri::State<'_, AppState>,
    id: Uuid,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    state
        .agent_manager
        .finalize_agent_spawn(id, (cols, rows))
        .await
        .map_err(|e| e.to_string())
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
///
/// Returns detailed information about stopped agents and any failures.
#[tauri::command]
pub async fn stop_all_agents(state: tauri::State<'_, AppState>) -> Result<StopAllResponse, String> {
    let results = state.agent_manager.stop_all_agents().await;

    let mut stopped_ids = Vec::new();
    let mut failures = Vec::new();

    for result in results {
        match result {
            Ok(id) => stopped_ids.push(id),
            Err(e) => {
                // Extract agent ID from error if possible
                let agent_id = match &e {
                    crate::agents::AgentError::NotFound(id) => *id,
                    _ => Uuid::nil(), // Fallback for errors without agent ID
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

/// Restart an agent by stopping and respawning with the same configuration.
///
/// Returns the new agent ID.
#[tauri::command]
pub async fn restart_agent(
    state: tauri::State<'_, AppState>,
    id: Uuid,
) -> Result<RestartResponse, String> {
    let new_id = state
        .agent_manager
        .restart_agent(id)
        .await
        .map_err(|e| e.to_string())?;

    Ok(RestartResponse { old_id: id, new_id })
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

/// Start output streaming for an agent.
///
/// Called by frontend when terminal is mounted and ready to receive data.
/// This prevents the race condition where output buffers before terminal is sized.
#[tauri::command]
pub async fn start_agent_output(state: tauri::State<'_, AppState>, id: Uuid) -> Result<(), String> {
    state
        .agent_manager
        .start_agent_output(id)
        .await
        .map_err(|e| e.to_string())
}
