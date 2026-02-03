//! Workspace management module.
//!
//! Contains utilities for git worktree operations.
//! Main state management moved to state.rs (Project, ManagedWorktree).

pub mod worktree;

pub use worktree::WorktreeManager;
