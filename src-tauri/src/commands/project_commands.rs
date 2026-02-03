//! Tauri commands for project operations.

use std::path::PathBuf;
use std::process::Stdio;

use serde::{Deserialize, Serialize};
use tokio::process::Command;
use uuid::Uuid;

use crate::state::{AppState, Project};

/// Response for project open operation.
#[derive(Debug, Serialize, Deserialize)]
pub struct ProjectInfo {
    pub id: Uuid,
    pub name: String,
    pub root_path: String,
    pub default_branch: String,
}

impl From<Project> for ProjectInfo {
    fn from(p: Project) -> Self {
        Self {
            id: p.id,
            name: p.name,
            root_path: p.root_path.display().to_string(),
            default_branch: p.default_branch,
        }
    }
}

/// Open a project (git repository).
///
/// Validates the path is a git repository and extracts metadata.
#[tauri::command]
pub async fn open_project(
    state: tauri::State<'_, AppState>,
    path: String,
) -> Result<ProjectInfo, String> {
    let repo_path = PathBuf::from(&path);

    // Validate path exists
    if !repo_path.exists() {
        return Err(format!("Path does not exist: {path}"));
    }

    // Check if it's a git repository
    let output = Command::new("git")
        .args(["rev-parse", "--is-inside-work-tree"])
        .current_dir(&repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to run git: {e}"))?;

    if !output.status.success() {
        return Err(format!("Not a git repository: {path}"));
    }

    // Get the repository root (in case user selected a subdirectory)
    let output = Command::new("git")
        .args(["rev-parse", "--show-toplevel"])
        .current_dir(&repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to get repo root: {e}"))?;

    let root_path = if output.status.success() {
        PathBuf::from(String::from_utf8_lossy(&output.stdout).trim())
    } else {
        repo_path.clone()
    };

    // Get the default branch
    let default_branch = get_default_branch(&root_path).await.unwrap_or_else(|_| "main".to_string());

    // Extract project name from path
    let name = root_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Unknown".to_string());

    let project = Project::new(name, root_path, default_branch);
    let info = ProjectInfo::from(project.clone());

    state.set_project(project).await;

    tracing::info!(project_id = %info.id, name = %info.name, "Project opened");

    Ok(info)
}

/// Get the current project.
#[tauri::command]
pub async fn get_project(state: tauri::State<'_, AppState>) -> Result<Option<ProjectInfo>, String> {
    let project = state.get_project().await;
    Ok(project.map(ProjectInfo::from))
}

/// Close the current project.
#[tauri::command]
pub async fn close_project(state: tauri::State<'_, AppState>) -> Result<(), String> {
    // Stop all agents first
    let _ = state.agent_manager.stop_all_agents().await;

    state.clear_project().await;
    tracing::info!("Project closed");

    Ok(())
}

/// Get the default branch for a repository.
async fn get_default_branch(repo_path: &PathBuf) -> Result<String, String> {
    // Try to get the default branch from remote
    let output = Command::new("git")
        .args(["symbolic-ref", "refs/remotes/origin/HEAD"])
        .current_dir(repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        let branch = String::from_utf8_lossy(&output.stdout)
            .trim()
            .strip_prefix("refs/remotes/origin/")
            .unwrap_or("main")
            .to_string();
        return Ok(branch);
    }

    // Fallback: check if main or master exists
    let output = Command::new("git")
        .args(["branch", "--list", "main"])
        .current_dir(repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if output.status.success() && !output.stdout.is_empty() {
        return Ok("main".to_string());
    }

    let output = Command::new("git")
        .args(["branch", "--list", "master"])
        .current_dir(repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if output.status.success() && !output.stdout.is_empty() {
        return Ok("master".to_string());
    }

    // Final fallback: get current branch
    let output = Command::new("git")
        .args(["branch", "--show-current"])
        .current_dir(repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        return Ok(String::from_utf8_lossy(&output.stdout).trim().to_string());
    }

    Ok("main".to_string())
}

/// Check if required tools (Ghostty, Claude Code) are available.
#[tauri::command]
pub async fn check_requirements() -> Result<RequirementsStatus, String> {
    use crate::agents::AgentManager;

    let ghostty_available = AgentManager::check_ghostty_available().await.is_ok();
    let claude_available = AgentManager::check_claude_available().await.is_ok();

    Ok(RequirementsStatus {
        ghostty_available,
        claude_available,
    })
}

/// Status of required tools.
#[derive(Debug, Serialize, Deserialize)]
pub struct RequirementsStatus {
    pub ghostty_available: bool,
    pub claude_available: bool,
}
