//! Tauri commands for git operations.

use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use crate::git::GitManager;

/// Git status information.
#[derive(Debug, Serialize, Deserialize)]
pub struct GitStatus {
    pub branch: Option<String>,
    pub is_clean: bool,
    pub staged: Vec<String>,
    pub unstaged: Vec<String>,
    pub untracked: Vec<String>,
}

/// Git diff information.
#[derive(Debug, Serialize, Deserialize)]
pub struct GitDiff {
    pub file_path: String,
    pub diff: String,
}

/// Per-file diff statistics (insertions and deletions).
#[derive(Debug, Serialize, Deserialize)]
pub struct FileDiffStat {
    pub insertions: u32,
    pub deletions: u32,
}

/// Get git status for a directory.
#[tauri::command]
pub async fn git_status(path: String) -> Result<GitStatus, String> {
    let manager = GitManager::new(&path).map_err(|e| e.to_string())?;
    manager.status().await.map_err(|e| e.to_string())
}

/// Get git diff for a file.
#[tauri::command]
pub async fn git_diff(path: String, file_path: Option<String>) -> Result<String, String> {
    let manager = GitManager::new(&path).map_err(|e| e.to_string())?;
    manager
        .diff(file_path.as_deref())
        .await
        .map_err(|e| e.to_string())
}

/// Stage a file.
#[tauri::command]
pub async fn git_stage(path: String, file_path: String) -> Result<(), String> {
    let manager = GitManager::new(&path).map_err(|e| e.to_string())?;
    manager.stage(&file_path).await.map_err(|e| e.to_string())
}

/// Unstage a file.
#[tauri::command]
pub async fn git_unstage(path: String, file_path: String) -> Result<(), String> {
    let manager = GitManager::new(&path).map_err(|e| e.to_string())?;
    manager.unstage(&file_path).await.map_err(|e| e.to_string())
}

/// Create a commit.
#[tauri::command]
pub async fn git_commit(path: String, message: String) -> Result<String, String> {
    let manager = GitManager::new(&path).map_err(|e| e.to_string())?;
    manager.commit(&message).await.map_err(|e| e.to_string())
}

/// Get per-file diff statistics (insertions/deletions).
#[tauri::command]
pub async fn git_diff_stats(path: String) -> Result<HashMap<String, FileDiffStat>, String> {
    let manager = GitManager::new(&path).map_err(|e| e.to_string())?;
    manager.diff_stats().await.map_err(|e| e.to_string())
}
