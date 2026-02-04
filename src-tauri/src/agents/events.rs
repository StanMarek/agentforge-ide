//! Claude Code JSON event types for AgentForge.
//!
//! These types match `claude --output-format stream-json` output.
//! See docs/claude-json-format.md for format documentation.

use serde::{Deserialize, Serialize};
use uuid::Uuid;

// === Top-Level Event ===

/// Top-level event from Claude Code JSON stream.
/// Each stdout line is one of these event types.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum ClaudeEvent {
    System(SystemEvent),
    Assistant(AssistantEvent),
    User(UserEvent),
    Result(ResultEvent),
}

// === System Events ===

/// System events for session lifecycle (init, hooks).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "subtype", rename_all = "snake_case")]
pub enum SystemEvent {
    Init {
        cwd: String,
        session_id: String,
        #[serde(default)]
        tools: Vec<String>,
        model: String,
        #[serde(rename = "permissionMode")]
        permission_mode: String,
        claude_code_version: String,
        uuid: String,
    },
    HookStarted {
        hook_id: String,
        hook_name: String,
        hook_event: String,
        session_id: String,
        uuid: String,
    },
    HookResponse {
        hook_id: String,
        hook_name: String,
        hook_event: String,
        outcome: String,
        #[serde(default)]
        output: Option<String>,
        #[serde(default)]
        exit_code: Option<i32>,
        session_id: String,
        uuid: String,
    },
}

// === Assistant Events ===

/// Assistant event containing model response.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssistantEvent {
    pub message: AssistantMessage,
    pub session_id: String,
    pub uuid: String,
    #[serde(default)]
    pub parent_tool_use_id: Option<String>,
}

/// Message content from the assistant.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssistantMessage {
    pub id: String,
    pub model: String,
    #[serde(rename = "type")]
    pub message_type: String,
    pub role: String,
    pub content: Vec<ContentBlock>,
    #[serde(default)]
    pub usage: Option<UsageInfo>,
    #[serde(default)]
    pub stop_reason: Option<String>,
}

/// Content block within an assistant message.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ContentBlock {
    Text { text: String },
    ToolUse {
        id: String,
        name: String,
        input: serde_json::Value,
    },
}

/// Token usage information.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsageInfo {
    pub input_tokens: u64,
    pub output_tokens: u64,
    #[serde(default)]
    pub cache_creation_input_tokens: Option<u64>,
    #[serde(default)]
    pub cache_read_input_tokens: Option<u64>,
}

// === User Events ===

/// User event containing tool results.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserEvent {
    pub message: UserMessage,
    pub session_id: String,
    pub uuid: String,
    #[serde(default)]
    pub tool_use_result: Option<serde_json::Value>,
}

/// User message containing tool results.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserMessage {
    pub role: String,
    pub content: Vec<ToolResultBlock>,
}

/// Tool result block from user message.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolResultBlock {
    #[serde(rename = "type")]
    pub block_type: String,
    pub tool_use_id: String,
    pub content: String,
    #[serde(default)]
    pub is_error: bool,
}

// === Result Events ===

/// Result event marking session completion.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResultEvent {
    pub subtype: ResultSubtype,
    pub is_error: bool,
    pub duration_ms: u64,
    #[serde(default)]
    pub duration_api_ms: Option<u64>,
    pub num_turns: u32,
    pub result: String,
    pub session_id: String,
    #[serde(default)]
    pub total_cost_usd: Option<f64>,
    #[serde(default)]
    pub usage: Option<UsageInfo>,
    #[serde(default)]
    pub permission_denials: Vec<PermissionDenial>,
    pub uuid: String,
}

/// Result subtype indicating completion status.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ResultSubtype {
    Success,
    Error,
    Interrupted,
}

/// Permission denial information.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PermissionDenial {
    pub tool_name: String,
    pub tool_use_id: String,
    pub tool_input: serde_json::Value,
}

// === Frontend Event Payloads ===

/// Event payload for agent:event (structured Claude events).
#[derive(Debug, Clone, Serialize)]
pub struct AgentEventPayload {
    pub agent_id: Uuid,
    pub event: ClaudeEvent,
}

/// Event payload for agent:status-changed.
#[derive(Debug, Clone, Serialize)]
pub struct StatusChangePayload {
    pub agent_id: Uuid,
    pub status: super::AgentStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub permission_denials: Option<Vec<PermissionDenial>>,
}

// === Session Statistics ===

/// Session statistics from result event.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SessionStats {
    pub duration_ms: u64,
    pub num_turns: u32,
    pub total_cost_usd: Option<f64>,
    pub input_tokens: u64,
    pub output_tokens: u64,
}
