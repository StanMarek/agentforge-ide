//! Workspace management module.
//!
//! Handles git worktree operations for isolated agent workspaces.

pub mod worktree;

pub use worktree::WorktreeManager;
