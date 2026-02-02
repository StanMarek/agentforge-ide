//! Workspace management module.
//!
//! Handles git worktree operations for isolated agent workspaces.

pub mod types;
pub mod worktree;

pub use types::{WorkspaceInfo, WorktreeState};
pub use worktree::WorktreeManager;
