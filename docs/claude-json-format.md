# Claude Code JSON Stream Format

## Overview

Documentation of `claude --output-format stream-json --verbose` event types, captured for the AgentForge terminal-to-chat migration.

**Purpose**: Verify actual JSON output format before implementing Phase 1 of the migration plan.

**Date**: 2026-02-04
**Claude Code Version**: 2.1.31

---

## Key Findings Summary

| Requirement | Status | Details |
|-------------|--------|---------|
| JSON streaming works | **YES** | Each line is valid JSON with `type` field |
| Tool use events exist | **YES** | `type: "assistant"` with `content[].type: "tool_use"` |
| Tool result events exist | **YES** | `type: "user"` with `content[].type: "tool_result"` |
| Input request events | **NO** | No explicit `input_request` event type |
| Permission denial detection | **YES** | `permission_denials` array in `result` event |
| Session/turn tracking | **YES** | `session_id`, `num_turns`, `uuid` fields |

---

## Event Types

### 1. System Events (`type: "system"`)

Session lifecycle events.

#### 1.1 Hook Events

```json
{
  "type": "system",
  "subtype": "hook_started",
  "hook_id": "uuid",
  "hook_name": "SessionStart:startup",
  "hook_event": "SessionStart",
  "uuid": "uuid",
  "session_id": "uuid"
}
```

```json
{
  "type": "system",
  "subtype": "hook_response",
  "hook_id": "uuid",
  "hook_name": "SessionStart:startup",
  "hook_event": "SessionStart",
  "output": "{ ... }",
  "stdout": "...",
  "stderr": "",
  "exit_code": 0,
  "outcome": "success",
  "uuid": "uuid",
  "session_id": "uuid"
}
```

#### 1.2 Init Event

Provides session configuration and available tools. **Emitted once per session.**

```json
{
  "type": "system",
  "subtype": "init",
  "cwd": "/path/to/working/dir",
  "session_id": "uuid",
  "tools": ["Task", "Bash", "Read", "Write", "Edit", "Glob", "Grep", ...],
  "mcp_servers": [...],
  "model": "claude-opus-4-5-20251101",
  "permissionMode": "default",  // or "bypassPermissions"
  "slash_commands": [...],
  "agents": [...],
  "skills": [...],
  "plugins": [...],
  "claude_code_version": "2.1.31",
  "uuid": "uuid"
}
```

### 2. Assistant Events (`type: "assistant"`)

Model responses, including text and tool use.

#### 2.1 Text Response

```json
{
  "type": "assistant",
  "message": {
    "model": "claude-opus-4-5-20251101",
    "id": "msg_xxx",
    "type": "message",
    "role": "assistant",
    "content": [
      {"type": "text", "text": "Hello"}
    ],
    "stop_reason": null,
    "stop_sequence": null,
    "usage": {
      "input_tokens": 3,
      "output_tokens": 2,
      "cache_creation_input_tokens": 42572,
      "cache_read_input_tokens": 0
    }
  },
  "parent_tool_use_id": null,
  "session_id": "uuid",
  "uuid": "uuid"
}
```

#### 2.2 Tool Use

```json
{
  "type": "assistant",
  "message": {
    "model": "claude-opus-4-5-20251101",
    "id": "msg_xxx",
    "type": "message",
    "role": "assistant",
    "content": [
      {
        "type": "tool_use",
        "id": "toolu_01XXX",
        "name": "Read",
        "input": {"file_path": "/path/to/file"}
      }
    ],
    "usage": {...}
  },
  "session_id": "uuid",
  "uuid": "uuid"
}
```

**Tool names observed:**
- `Read` - File reading
- `Write` - File creation
- `Bash` - Command execution
- `Edit` - File editing
- `Glob` - File pattern matching
- `Grep` - Content searching
- `Task` - Subagent spawning
- `AskUserQuestion` - User input prompting

### 3. User Events (`type: "user"`)

Tool results returned to the model.

#### 3.1 Successful Tool Result

```json
{
  "type": "user",
  "message": {
    "role": "user",
    "content": [
      {
        "type": "tool_result",
        "tool_use_id": "toolu_01XXX",
        "content": "File contents here...",
        "is_error": false
      }
    ]
  },
  "session_id": "uuid",
  "uuid": "uuid",
  "tool_use_result": {
    "type": "text",
    "file": {
      "filePath": "/path/to/file",
      "content": "...",
      "numLines": 47,
      "startLine": 1,
      "totalLines": 47
    }
  }
}
```

#### 3.2 Permission Denied Tool Result

**CRITICAL: This is how permission denials appear in the stream.**

```json
{
  "type": "user",
  "message": {
    "role": "user",
    "content": [
      {
        "type": "tool_result",
        "content": "Claude requested permissions to write to /path/file, but you haven't granted it yet.",
        "is_error": true,
        "tool_use_id": "toolu_01XXX"
      }
    ]
  },
  "session_id": "uuid",
  "uuid": "uuid",
  "tool_use_result": "Error: Claude requested permissions to write to /path/file, but you haven't granted it yet."
}
```

#### 3.3 Bash Command Result

```json
{
  "type": "user",
  "message": {
    "role": "user",
    "content": [
      {
        "type": "tool_result",
        "tool_use_id": "toolu_01XXX",
        "content": "test",
        "is_error": false
      }
    ]
  },
  "session_id": "uuid",
  "uuid": "uuid",
  "tool_use_result": {
    "stdout": "test",
    "stderr": "",
    "interrupted": false,
    "isImage": false
  }
}
```

### 4. Result Events (`type: "result"`)

Session completion. **Emitted at the end of each turn.**

```json
{
  "type": "result",
  "subtype": "success",  // or "error", "interrupted"
  "is_error": false,
  "duration_ms": 3741,
  "duration_api_ms": 3438,
  "num_turns": 1,
  "result": "Hello",  // Final text result
  "stop_reason": null,
  "session_id": "uuid",
  "total_cost_usd": 0.26619,
  "usage": {
    "input_tokens": 3,
    "output_tokens": 4,
    "cache_creation_input_tokens": 42572,
    "cache_read_input_tokens": 0
  },
  "permission_denials": [],  // IMPORTANT: Array of denied tool uses
  "uuid": "uuid"
}
```

**`permission_denials` array when permission was denied:**
```json
{
  "permission_denials": [
    {
      "tool_name": "Write",
      "tool_use_id": "toolu_01XXX",
      "tool_input": {
        "file_path": "/path/to/file",
        "content": "..."
      }
    }
  ]
}
```

---

## Input Detection Strategy

### Finding: No Explicit `input_request` Event

The JSON stream format does **NOT** include a dedicated `input_request` event type. When the agent needs user input:

1. **In print mode (`--output-format stream-json` without interactive session):**
   - The session ends with a `result` event
   - The agent's question appears as the final `result` text
   - Multi-turn requires restarting with `--resume` flag

2. **For permission prompts:**
   - A `tool_use` event is emitted for the tool requiring permission
   - A `user` event with `is_error: true` follows if permission is denied
   - The `result` event includes `permission_denials` array

### Recommended Detection Approach

For AgentForge's chat architecture:

1. **Permission waiting detection:**
   - Parse `user` events where `content[].is_error: true` AND content contains "permissions"
   - Check `result.permission_denials` array for pending approvals

2. **General input waiting detection:**
   - If session ends with `result` and no `permission_denials`, the agent has completed
   - For interactive mode (not print mode), need to detect when stdin is being read

3. **Status inference:**
   - `assistant` event → Agent is WORKING
   - `user` event with error mentioning permissions → Agent is WAITING_FOR_PERMISSION
   - `result` event with empty `permission_denials` → Agent is COMPLETED
   - `result` event with non-empty `permission_denials` → Agent is WAITING_FOR_PERMISSION

---

## Permission Prompt Handling

### How Permission Prompts Appear

1. **Tool Use Request:**
```json
{"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "Write", ...}]}}
```

2. **Permission Denied Response:**
```json
{"type": "user", "message": {"content": [{"type": "tool_result", "is_error": true, "content": "Claude requested permissions..."}]}}
```

3. **Agent Response to Denial:**
```json
{"type": "assistant", "message": {"content": [{"type": "text", "text": "The file write requires your permission..."}]}}
```

4. **Session Result with Denial Info:**
```json
{"type": "result", "permission_denials": [{"tool_name": "Write", "tool_input": {...}}]}
```

### Permission Modes

The `init` event contains `permissionMode`:
- `"default"` - Permissions required for sensitive operations
- `"bypassPermissions"` - All operations auto-approved (`--dangerously-skip-permissions`)

---

## Sample Event Sequences

### Basic Hello (no tools)

```
1. system:hook_started → SessionStart hook begins
2. system:hook_response → Hook completes
3. system:init → Session initialized with tools/config
4. assistant → Model responds with text "Hello"
5. result → Session completes with success
```

### File Read Operation

```
1. system:init → Session initialized
2. assistant → Tool use: Read with file_path
3. user → Tool result: File contents
4. assistant → Text response with file info
5. result → Session completes
```

### File Write with Permission Denied

```
1. system:init → Session initialized
2. assistant → Tool use: Write with file_path + content
3. user → Tool result: is_error=true, "permissions" message
4. assistant → Text asking for permission
5. result → permission_denials array populated
```

### Bash Command Execution

```
1. system:init → Session initialized
2. assistant → Tool use: Bash with command
3. user → Tool result: stdout/stderr/exit_code
4. assistant → Text summarizing output
5. result → Session completes
```

---

## Go/No-Go Decision

| Condition | Status | Action |
|-----------|--------|--------|
| `input_request` events exist | **NO** | Use `permission_denials` + tool result errors |
| Permission prompts have distinct format | **YES** | `is_error: true` + `permission_denials` array |
| Event format matches plan assumptions | **PARTIAL** | Events are `assistant`/`user`, not `message`/`tool_use` at top level |
| Format is radically different | **NO** | Structure is close, need minor enum adjustments |

### Decision: **GO** with modifications

The format is viable but requires these adjustments to the Phase 1 plan:

1. **Update `AgentEvent` enum to match actual format:**
   - Top-level types: `system`, `assistant`, `user`, `result`
   - Nested content contains `tool_use`, `tool_result`, `text`

2. **Implement permission detection via:**
   - `user` events with `is_error: true`
   - `result.permission_denials` array

3. **Status detection strategy:**
   - WORKING: When receiving `assistant` events
   - WAITING_FOR_PERMISSION: When `permission_denials` is non-empty
   - COMPLETED: When `result` event with empty `permission_denials`

---

## v1 Scope Confirmation

### In Scope (Verified Achievable)

| Feature | Verification |
|---------|-------------|
| Streaming JSON parsing | Confirmed - JSONL format |
| Tool use display (Read, Write, Bash, Edit) | Confirmed - tool names in events |
| Permission prompts | Confirmed - via `permission_denials` |
| Agent status (working/waiting/done) | Confirmed - via event types |
| Cost tracking | Confirmed - `total_cost_usd` in result |
| Session persistence | Confirmed - `session_id` for `--resume` |

### Deferred (Additional Complexity)

| Feature | Reason |
|---------|--------|
| Interactive multi-turn | Requires stdin piping, not just stdout parsing |
| AskUserQuestion handling | Needs input mechanism to reply |
| Subagent tracking | `Task` tool spawns nested agents |

---

## Rust Type Definitions (Updated from Findings)

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum AgentEvent {
    System(SystemEvent),
    Assistant(AssistantEvent),
    User(UserEvent),
    Result(ResultEvent),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "subtype", rename_all = "snake_case")]
pub enum SystemEvent {
    Init {
        cwd: String,
        session_id: String,
        tools: Vec<String>,
        model: String,
        permission_mode: String,
        claude_code_version: String,
    },
    HookStarted { hook_name: String, hook_id: String },
    HookResponse { hook_name: String, outcome: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssistantEvent {
    pub message: AssistantMessage,
    pub session_id: String,
    pub uuid: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssistantMessage {
    pub id: String,
    pub model: String,
    pub content: Vec<ContentBlock>,
    pub usage: Option<UsageInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ContentBlock {
    Text { text: String },
    ToolUse { id: String, name: String, input: serde_json::Value },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserEvent {
    pub message: UserMessage,
    pub session_id: String,
    pub uuid: String,
    pub tool_use_result: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserMessage {
    pub content: Vec<ToolResultBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolResultBlock {
    pub tool_use_id: String,
    pub content: String,
    #[serde(default)]
    pub is_error: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResultEvent {
    pub subtype: String, // "success", "error", "interrupted"
    pub is_error: bool,
    pub duration_ms: u64,
    pub num_turns: u32,
    pub result: String,
    pub session_id: String,
    pub total_cost_usd: f64,
    pub permission_denials: Vec<PermissionDenial>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PermissionDenial {
    pub tool_name: String,
    pub tool_use_id: String,
    pub tool_input: serde_json::Value,
}
```

---

## References

- Sample files: `docs/json-samples/`
- Claude Code documentation: `claude --help`
- Existing spawn code: `src-tauri/src/agents/manager.rs:356-393`
