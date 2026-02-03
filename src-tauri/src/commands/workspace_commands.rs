//! Tauri commands for workspace/worktree operations.

use std::path::PathBuf;
use std::process::Stdio;

use serde::{Deserialize, Serialize};
use tokio::process::Command;
use uuid::Uuid;

use crate::agents::AgentConfig;
use crate::state::{AppState, ManagedWorktree, WorktreeStatus};

/// Information about a worktree (for frontend).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorktreeInfo {
    pub id: Uuid,
    pub name: String,
    pub path: String,
    pub branch: String,
    pub base_branch: String,
    pub status: WorktreeStatus,
    pub agent_id: Option<Uuid>,
    pub task: Option<String>,
    pub created_at: String,
}

impl From<ManagedWorktree> for WorktreeInfo {
    fn from(w: ManagedWorktree) -> Self {
        Self {
            id: w.id,
            name: w.name,
            path: w.path.display().to_string(),
            branch: w.branch,
            base_branch: w.base_branch,
            status: w.status,
            agent_id: w.agent_id,
            task: w.task,
            created_at: w.created_at.to_rfc3339(),
        }
    }
}

/// Request to create a managed worktree.
#[derive(Debug, Deserialize)]
pub struct CreateWorktreeRequest {
    /// Branch name for the new worktree.
    pub branch_name: String,
    /// Optional task description for the agent.
    pub task: Option<String>,
}

/// List all managed worktrees for the current project.
#[tauri::command]
pub async fn list_managed_worktrees(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<WorktreeInfo>, String> {
    let worktrees = state.list_worktrees().await;
    Ok(worktrees.into_iter().map(WorktreeInfo::from).collect())
}

/// Get a specific worktree by ID.
#[tauri::command]
pub async fn get_worktree(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
) -> Result<WorktreeInfo, String> {
    state
        .get_worktree(worktree_id)
        .await
        .map(WorktreeInfo::from)
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))
}

/// Create a new managed worktree with a branch.
#[tauri::command]
pub async fn create_managed_worktree(
    state: tauri::State<'_, AppState>,
    branch_name: String,
    task: Option<String>,
) -> Result<WorktreeInfo, String> {
    let project = state
        .get_project()
        .await
        .ok_or("No project is open")?;

    let repo_path = &project.root_path;
    let base_branch = &project.default_branch;

    // Generate worktree path (sibling to repo, prefixed with repo name)
    let worktree_dir_name = format!("{}-{}", project.name, branch_name);
    let worktree_path = repo_path
        .parent()
        .ok_or("Cannot determine parent directory")?
        .join(&worktree_dir_name);

    // Check if branch already exists
    let branch_exists = check_branch_exists(repo_path, &branch_name).await?;

    if branch_exists {
        // Create worktree from existing branch
        let output = Command::new("git")
            .args(["worktree", "add", worktree_path.to_str().unwrap_or(""), &branch_name])
            .current_dir(repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await
            .map_err(|e| format!("Failed to create worktree: {e}"))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Git worktree add failed: {stderr}"));
        }
    } else {
        // Create new branch and worktree
        let output = Command::new("git")
            .args([
                "worktree",
                "add",
                "-b",
                &branch_name,
                worktree_path.to_str().unwrap_or(""),
                base_branch,
            ])
            .current_dir(repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await
            .map_err(|e| format!("Failed to create worktree: {e}"))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Git worktree add failed: {stderr}"));
        }
    }

    // Create managed worktree entry
    let worktree = ManagedWorktree::new(
        branch_name.clone(),
        worktree_path,
        branch_name,
        base_branch.clone(),
        task,
    );

    let info = WorktreeInfo::from(worktree.clone());
    state.add_worktree(worktree).await;

    tracing::info!(worktree_id = %info.id, branch = %info.branch, "Managed worktree created");

    Ok(info)
}

/// Delete a managed worktree.
#[tauri::command]
pub async fn delete_managed_worktree(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
) -> Result<(), String> {
    let project = state
        .get_project()
        .await
        .ok_or("No project is open")?;

    let worktree = state
        .get_worktree(worktree_id)
        .await
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))?;

    // Stop agent if running
    if let Some(agent_id) = worktree.agent_id {
        let _ = state.agent_manager.stop_agent(agent_id).await;
    }

    // Remove the git worktree
    let output = Command::new("git")
        .args(["worktree", "remove", "--force", worktree.path.to_str().unwrap_or("")])
        .current_dir(&project.root_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to remove worktree: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Git worktree remove failed: {stderr}"));
    }

    // Remove from state
    state.remove_worktree(worktree_id).await;

    tracing::info!(worktree_id = %worktree_id, "Managed worktree deleted");

    Ok(())
}

/// Spawn an agent for a worktree.
#[tauri::command]
pub async fn spawn_agent_for_worktree(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
    model: Option<String>,
    resume: bool,
) -> Result<Uuid, String> {
    let mut worktree = state
        .get_worktree(worktree_id)
        .await
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))?;

    // Check if agent is already running
    if worktree.agent_id.is_some() && worktree.status == WorktreeStatus::AgentRunning {
        return Err("Agent is already running for this worktree".to_string());
    }

    // Build config
    let config = AgentConfig {
        working_dir: worktree.path.clone(),
        model,
        task: worktree.task.clone(),
        resume_session_id: if resume {
            worktree.claude_session_id.clone()
        } else {
            None
        },
        ..Default::default()
    };

    // Spawn agent
    let agent_id = state
        .agent_manager
        .spawn_agent_in_ghostty(worktree.name.clone(), Some(worktree_id), config)
        .await
        .map_err(|e| e.to_string())?;

    // Update worktree state
    worktree.agent_id = Some(agent_id);
    worktree.status = WorktreeStatus::AgentRunning;
    state.update_worktree(worktree).await;

    tracing::info!(worktree_id = %worktree_id, agent_id = %agent_id, "Agent spawned for worktree");

    Ok(agent_id)
}

/// Stop the agent for a worktree.
#[tauri::command]
pub async fn stop_agent_for_worktree(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
) -> Result<(), String> {
    let mut worktree = state
        .get_worktree(worktree_id)
        .await
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))?;

    if let Some(agent_id) = worktree.agent_id {
        state
            .agent_manager
            .stop_agent(agent_id)
            .await
            .map_err(|e| e.to_string())?;
    }

    // Update status based on whether there are changes
    worktree.agent_id = None;
    worktree.status = WorktreeStatus::Idle; // Will be updated by git status check
    state.update_worktree(worktree).await;

    tracing::info!(worktree_id = %worktree_id, "Agent stopped for worktree");

    Ok(())
}

/// Open a Ghostty terminal for a worktree (without starting Claude Code).
#[tauri::command]
pub async fn open_worktree_terminal(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
) -> Result<(), String> {
    let worktree = state
        .get_worktree(worktree_id)
        .await
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))?;

    let worktree_path = worktree.path.to_str().unwrap_or(".");

    // Open Ghostty in the worktree directory
    // On macOS, use `open -na Ghostty.app`
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-na", "Ghostty.app", "--args", "--working-directory", worktree_path])
            .spawn()
            .map_err(|e| format!("Failed to open Ghostty: {e}"))?;
    }

    // On other platforms, use the ghostty CLI directly
    #[cfg(not(target_os = "macos"))]
    {
        Command::new("ghostty")
            .arg("-d")
            .arg(worktree_path)
            .spawn()
            .map_err(|e| format!("Failed to open Ghostty: {e}"))?;
    }

    tracing::info!(worktree_id = %worktree_id, "Opened terminal for worktree");

    Ok(())
}

/// Check for changes in a worktree and update its status.
#[tauri::command]
pub async fn refresh_worktree_status(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
) -> Result<WorktreeInfo, String> {
    let mut worktree = state
        .get_worktree(worktree_id)
        .await
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))?;

    // Skip if agent is running
    if worktree.status == WorktreeStatus::AgentRunning {
        return Ok(WorktreeInfo::from(worktree));
    }

    // Check git status
    let has_changes = check_has_changes(&worktree.path).await?;

    worktree.status = if has_changes {
        WorktreeStatus::HasChanges
    } else {
        WorktreeStatus::Idle
    };

    state.update_worktree(worktree.clone()).await;

    Ok(WorktreeInfo::from(worktree))
}

/// Check if a branch exists.
async fn check_branch_exists(repo_path: &PathBuf, branch_name: &str) -> Result<bool, String> {
    let output = Command::new("git")
        .args(["branch", "--list", branch_name])
        .current_dir(repo_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to check branch: {e}"))?;

    Ok(output.status.success() && !output.stdout.is_empty())
}

/// Check if a worktree has uncommitted changes.
async fn check_has_changes(worktree_path: &PathBuf) -> Result<bool, String> {
    let output = Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(worktree_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to check git status: {e}"))?;

    Ok(!output.stdout.is_empty())
}

/// Merge result containing status info.
#[derive(Debug, Serialize, Deserialize)]
pub struct MergeResult {
    pub success: bool,
    pub message: String,
    pub commit_hash: Option<String>,
}

/// Merge a worktree's branch back to the base branch.
#[tauri::command]
pub async fn merge_worktree(
    state: tauri::State<'_, AppState>,
    worktree_id: Uuid,
) -> Result<MergeResult, String> {
    let project = state
        .get_project()
        .await
        .ok_or("No project is open")?;

    let worktree = state
        .get_worktree(worktree_id)
        .await
        .ok_or_else(|| format!("Worktree not found: {worktree_id}"))?;

    // Check for uncommitted changes
    let has_changes = check_has_changes(&worktree.path).await?;
    if has_changes {
        return Err("Worktree has uncommitted changes. Please commit or discard them first.".to_string());
    }

    // Stop agent if running
    if let Some(agent_id) = worktree.agent_id {
        let _ = state.agent_manager.stop_agent(agent_id).await;
    }

    // Switch to the base branch in the main repo
    let checkout_output = Command::new("git")
        .args(["checkout", &worktree.base_branch])
        .current_dir(&project.root_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to checkout base branch: {e}"))?;

    if !checkout_output.status.success() {
        let stderr = String::from_utf8_lossy(&checkout_output.stderr);
        return Err(format!("Failed to checkout {}: {stderr}", worktree.base_branch));
    }

    // Merge the worktree branch
    let merge_output = Command::new("git")
        .args(["merge", "--no-ff", &worktree.branch, "-m", &format!("Merge branch '{}' into {}", worktree.branch, worktree.base_branch)])
        .current_dir(&project.root_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to merge branch: {e}"))?;

    if !merge_output.status.success() {
        let stderr = String::from_utf8_lossy(&merge_output.stderr);
        // Abort the merge if it failed
        let _ = Command::new("git")
            .args(["merge", "--abort"])
            .current_dir(&project.root_path)
            .output()
            .await;
        return Err(format!("Merge failed: {stderr}"));
    }

    // Get the merge commit hash
    let hash_output = Command::new("git")
        .args(["rev-parse", "HEAD"])
        .current_dir(&project.root_path)
        .stdout(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("Failed to get commit hash: {e}"))?;

    let commit_hash = String::from_utf8_lossy(&hash_output.stdout)
        .trim()
        .to_string();

    // Delete the worktree
    let _ = Command::new("git")
        .args(["worktree", "remove", "--force", worktree.path.to_str().unwrap_or("")])
        .current_dir(&project.root_path)
        .output()
        .await;

    // Delete the branch (optional, but keeps things clean)
    let _ = Command::new("git")
        .args(["branch", "-d", &worktree.branch])
        .current_dir(&project.root_path)
        .output()
        .await;

    // Remove from state
    state.remove_worktree(worktree_id).await;

    tracing::info!(
        worktree_id = %worktree_id,
        branch = %worktree.branch,
        base_branch = %worktree.base_branch,
        commit_hash = %commit_hash,
        "Worktree merged"
    );

    Ok(MergeResult {
        success: true,
        message: format!("Successfully merged '{}' into '{}'", worktree.branch, worktree.base_branch),
        commit_hash: Some(commit_hash),
    })
}
