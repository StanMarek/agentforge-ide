//! Agent management module.
//!
//! This module handles the lifecycle of Claude Code agent instances.
//! Each agent runs in an external Ghostty terminal window.

pub mod manager;

pub use manager::{
    AgentConfig, AgentError, AgentHandle, AgentManager, AgentSpawnedPayload, AgentStatus,
    AgentStoppedPayload,
};
