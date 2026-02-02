//! Agent management module.
//!
//! This module handles the lifecycle and I/O of Claude Code agent instances.
//! Each agent runs in its own PTY for terminal emulation.

pub mod manager;
pub mod session;

pub use manager::{AgentConfig, AgentError, AgentHandle, AgentManager, AgentStatus, PtyHandle};
pub use session::{AgentSnapshot, Session, SessionData, SessionMetadata};
