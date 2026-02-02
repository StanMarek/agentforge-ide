//! Git operations manager.
//!
//! Handles git status, diff, staging, and commit operations.

use std::path::PathBuf;
use std::process::Stdio;

use thiserror::Error;
use tokio::process::Command;

use crate::commands::git_commands::GitStatus;

/// Errors that can occur during git operations.
#[derive(Debug, Error)]
pub enum GitError {
    #[error("Invalid repository path: {0}")]
    InvalidRepo(String),

    #[error("Not a git repository: {0}")]
    NotGitRepo(String),

    #[error("Git command failed: {0}")]
    GitError(String),

    #[error("I/O error: {0}")]
    IoError(#[from] std::io::Error),
}

/// Manages git operations for a repository.
#[derive(Debug)]
pub struct GitManager {
    repo_path: PathBuf,
}

impl GitManager {
    /// Create a new git manager for a repository.
    pub fn new(repo_path: &str) -> Result<Self, GitError> {
        let path = PathBuf::from(repo_path);
        if !path.exists() {
            return Err(GitError::InvalidRepo(repo_path.to_string()));
        }
        Ok(Self { repo_path: path })
    }

    /// Get the current git status.
    pub async fn status(&self) -> Result<GitStatus, GitError> {
        // Get current branch
        let branch = self.get_current_branch().await.ok();

        // Get status
        let output = Command::new("git")
            .args(["status", "--porcelain=v1"])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            if stderr.contains("not a git repository") {
                return Err(GitError::NotGitRepo(self.repo_path.display().to_string()));
            }
            return Err(GitError::GitError(stderr.to_string()));
        }

        let stdout = String::from_utf8_lossy(&output.stdout);
        let (staged, unstaged, untracked) = parse_git_status(&stdout);

        Ok(GitStatus {
            branch,
            is_clean: staged.is_empty() && unstaged.is_empty() && untracked.is_empty(),
            staged,
            unstaged,
            untracked,
        })
    }

    /// Get the diff for a file or the whole repository.
    pub async fn diff(&self, file_path: Option<&str>) -> Result<String, GitError> {
        let mut args = vec!["diff"];
        if let Some(path) = file_path {
            args.push("--");
            args.push(path);
        }

        let output = Command::new("git")
            .args(&args)
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(GitError::GitError(stderr.to_string()));
        }

        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    }

    /// Stage a file.
    pub async fn stage(&self, file_path: &str) -> Result<(), GitError> {
        let output = Command::new("git")
            .args(["add", "--", file_path])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(GitError::GitError(stderr.to_string()));
        }

        Ok(())
    }

    /// Unstage a file.
    pub async fn unstage(&self, file_path: &str) -> Result<(), GitError> {
        let output = Command::new("git")
            .args(["reset", "HEAD", "--", file_path])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(GitError::GitError(stderr.to_string()));
        }

        Ok(())
    }

    /// Create a commit with the staged changes.
    pub async fn commit(&self, message: &str) -> Result<String, GitError> {
        let output = Command::new("git")
            .args(["commit", "-m", message])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(GitError::GitError(stderr.to_string()));
        }

        // Extract commit hash from output
        let stdout = String::from_utf8_lossy(&output.stdout);
        let commit_hash = stdout
            .lines()
            .next()
            .and_then(|line| line.split_whitespace().nth(1))
            .map(|s| s.trim_matches(|c| c == '[' || c == ']'))
            .unwrap_or("unknown")
            .to_string();

        Ok(commit_hash)
    }

    /// Get the current branch name.
    async fn get_current_branch(&self) -> Result<String, GitError> {
        let output = Command::new("git")
            .args(["branch", "--show-current"])
            .current_dir(&self.repo_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(GitError::GitError(stderr.to_string()));
        }

        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    }
}

/// Parse git status --porcelain output into staged, unstaged, and untracked files.
fn parse_git_status(output: &str) -> (Vec<String>, Vec<String>, Vec<String>) {
    let mut staged = Vec::new();
    let mut unstaged = Vec::new();
    let mut untracked = Vec::new();

    for line in output.lines() {
        if line.len() < 3 {
            continue;
        }

        let index_status = line.chars().next().unwrap_or(' ');
        let worktree_status = line.chars().nth(1).unwrap_or(' ');
        let file_path = line[3..].to_string();

        // Untracked files
        if index_status == '?' && worktree_status == '?' {
            untracked.push(file_path);
            continue;
        }

        // Staged changes (index has modifications)
        if index_status != ' ' && index_status != '?' {
            staged.push(file_path.clone());
        }

        // Unstaged changes (worktree has modifications)
        if worktree_status != ' ' && worktree_status != '?' {
            unstaged.push(file_path);
        }
    }

    (staged, unstaged, untracked)
}
