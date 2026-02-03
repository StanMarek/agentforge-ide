//! Git worktree management utilities.
//!
//! Provides low-level functionality for creating and managing git worktrees.
//! Higher-level managed worktree operations are in workspace_commands.rs.

use std::path::PathBuf;
use std::process::Stdio;

use serde::{Deserialize, Serialize};
use thiserror::Error;
use tokio::process::Command;

/// Errors that can occur during worktree operations.
#[derive(Debug, Error)]
pub enum WorktreeError {
    #[error("Invalid repository path: {0}")]
    InvalidRepo(String),

    #[error("Worktree already exists: {0}")]
    AlreadyExists(String),

    #[error("Worktree not found: {0}")]
    NotFound(String),

    #[error("Git command failed: {0}")]
    GitError(String),

    #[error("I/O error: {0}")]
    IoError(#[from] std::io::Error),
}

/// Basic worktree info from git worktree list.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitWorktreeInfo {
    pub path: String,
    pub branch: String,
    pub is_main: bool,
}

/// Manages git worktrees for a repository.
#[derive(Debug)]
pub struct WorktreeManager {
    repo_path: PathBuf,
}

impl WorktreeManager {
    /// Create a new worktree manager for a repository.
    pub fn new(repo_path: &str) -> Result<Self, WorktreeError> {
        let path = PathBuf::from(repo_path);
        if !path.exists() {
            return Err(WorktreeError::InvalidRepo(repo_path.to_string()));
        }
        Ok(Self { repo_path: path })
    }

    /// List all worktrees in the repository.
    pub async fn list(&self) -> Result<Vec<GitWorktreeInfo>, WorktreeError> {
        let output = Command::new("git")
            .args(["worktree", "list", "--porcelain"])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(WorktreeError::GitError(stderr.to_string()));
        }

        let stdout = String::from_utf8_lossy(&output.stdout);
        let worktrees = parse_worktree_list(&stdout);
        Ok(worktrees)
    }

    /// Create a new worktree for a branch.
    pub async fn create(
        &self,
        branch: &str,
        path: &str,
    ) -> Result<GitWorktreeInfo, WorktreeError> {
        let output = Command::new("git")
            .args(["worktree", "add", path, branch])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            if stderr.contains("already exists") {
                return Err(WorktreeError::AlreadyExists(path.to_string()));
            }
            return Err(WorktreeError::GitError(stderr.to_string()));
        }

        Ok(GitWorktreeInfo {
            path: path.to_string(),
            branch: branch.to_string(),
            is_main: false,
        })
    }

    /// Remove a worktree.
    pub async fn remove(&self, path: &str) -> Result<(), WorktreeError> {
        let output = Command::new("git")
            .args(["worktree", "remove", path])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            if stderr.contains("is not a working tree") {
                return Err(WorktreeError::NotFound(path.to_string()));
            }
            return Err(WorktreeError::GitError(stderr.to_string()));
        }

        Ok(())
    }
}

/// Parse the output of `git worktree list --porcelain`.
fn parse_worktree_list(output: &str) -> Vec<GitWorktreeInfo> {
    let mut worktrees = Vec::new();
    let mut current_path: Option<String> = None;
    let mut current_branch: Option<String> = None;
    let mut is_first = true;

    for line in output.lines() {
        if line.starts_with("worktree ") {
            // Save previous worktree if any
            if let (Some(path), Some(branch)) = (current_path.take(), current_branch.take()) {
                worktrees.push(GitWorktreeInfo {
                    path,
                    branch,
                    is_main: is_first,
                });
                is_first = false;
            }
            current_path = Some(line.strip_prefix("worktree ").unwrap_or("").to_string());
        } else if line.starts_with("branch ") {
            let branch = line
                .strip_prefix("branch refs/heads/")
                .unwrap_or(line.strip_prefix("branch ").unwrap_or(""));
            current_branch = Some(branch.to_string());
        } else if line.starts_with("HEAD ") {
            // Detached HEAD - use commit hash as "branch"
            if current_branch.is_none() {
                let hash = line.strip_prefix("HEAD ").unwrap_or("detached");
                current_branch = Some(format!("detached:{}", &hash[..7.min(hash.len())]));
            }
        }
    }

    // Don't forget the last one
    if let (Some(path), Some(branch)) = (current_path, current_branch) {
        worktrees.push(GitWorktreeInfo {
            path,
            branch,
            is_main: is_first,
        });
    }

    worktrees
}
