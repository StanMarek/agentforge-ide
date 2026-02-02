//! Tauri commands for workspace operations.

use serde::{Deserialize, Serialize};

use crate::workspace::WorktreeManager;

/// Information about a worktree.
#[derive(Debug, Serialize, Deserialize)]
pub struct WorktreeInfo {
    pub path: String,
    pub branch: String,
    pub is_main: bool,
}

/// List all worktrees in a repository.
#[tauri::command]
pub async fn list_worktrees(repo_path: String) -> Result<Vec<WorktreeInfo>, String> {
    let manager = WorktreeManager::new(&repo_path).map_err(|e| e.to_string())?;
    manager.list().await.map_err(|e| e.to_string())
}

/// Create a new worktree.
#[tauri::command]
pub async fn create_worktree(
    repo_path: String,
    branch: String,
    path: String,
) -> Result<WorktreeInfo, String> {
    let manager = WorktreeManager::new(&repo_path).map_err(|e| e.to_string())?;
    manager
        .create(&branch, &path)
        .await
        .map_err(|e| e.to_string())
}

/// Remove a worktree.
#[tauri::command]
pub async fn remove_worktree(repo_path: String, path: String) -> Result<(), String> {
    let manager = WorktreeManager::new(&repo_path).map_err(|e| e.to_string())?;
    manager.remove(&path).await.map_err(|e| e.to_string())
}
