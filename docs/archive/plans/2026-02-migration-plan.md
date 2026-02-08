# AgentForge Migration Plan: Terminal → Chat Architecture

## Executive Summary

This document outlines the migration from the current **terminal-based architecture** (xterm.js + CLI subprocess with TUI) to the new **chat-based architecture** (Claude Code JSON streaming + structured messages).

---

## ⚠️ CRITICAL PREREQUISITES (Must Complete Before Starting)

Before committing to this migration, the following blockers must be resolved:

### 1. Verify JSON Output Format (BLOCKING)

**The event format shown in this document is speculative.** The plan assumes events like:
```json
{"type": "message", "role": "assistant", "content": "..."}
{"type": "tool_use", "id": "toolu_01", "name": "Read", ...}
{"type": "input_request", "prompt": "..."}
```

**Action Required:**
```bash
# Run this and capture actual output:
claude --output-format stream-json "hello world"
claude --output-format stream-json "read package.json"
# Test permission prompt scenario
claude --output-format stream-json "run npm install some-package"
```

Document the actual event structure. If `input_request` events don't exist, the architecture needs redesign.

### 2. Thread/Project Hierarchy (SCOPE GAP)

The mockups (v3-chat.html, v3-input-state.html) show:
- Projects containing multiple threads (agentic-ide → Frontend Refactor, Auth Feature)
- Thread status indicators (running, waiting, idle)
- Thread timestamps and navigation

**This feature is NOT addressed in the migration phases.** Either:
- Add a Phase 0.5 for data model/persistence design
- Descope to flat agent list (no project hierarchy) for v1
- Extend timeline to accommodate

### 3. Permission Card Flow (SCOPE GAP)

The input-state mockup shows structured permission cards with:
- Approve/Deny buttons
- Command details (command, directory)
- Quick response buttons ("Yes, proceed", "Skip this step", "Use yarn instead")

This requires:
- Parsing permission request events (format unknown until prerequisite #1)
- Distinguishing permission prompts from general input requests
- Pre-defined quick response options

**Add explicit tasks for permission handling to Phase 2.**

### 4. Keep Terminal as Fallback (RISK MITIGATION)

**Do NOT remove xterm.js until chat approach is validated.** The plan currently says:
> - [ ] Remove xterm.js dependencies

Change to:
- [x] Add view mode toggle for terminal vs chat mode
- [ ] Keep xterm.js as fallback during transition
- [ ] Remove xterm.js only after 2+ weeks of stable chat usage

---

### Why Migrate?

The current terminal emulation approach has fundamental limitations:
- **Claude Code's TUI doesn't stream well to xterm.js** - cursor positioning, screen clearing, and redraws cause rendering issues
- **No structured data** - can't programmatically detect agent status, input requests, or completion
- **Hard to orchestrate** - managing 5-8 agents across terminals makes it difficult to see which is working, finished, or waiting for input

### Key Architectural Shift

| Aspect | Current (Terminal) | New (Chat) |
|--------|-------------------|------------|
| Agent Communication | CLI subprocess + PTY (TUI mode) | CLI with `--output-format stream-json` |
| Output Format | Raw terminal (ANSI codes) | Structured JSON events |
| UI Paradigm | Terminal emulator (xterm.js) | Chat interface (Markdown + components) |
| Rendering | Full terminal emulation | Code blocks, diff viewers, tool badges |
| Status Detection | Manual observation | Programmatic (parsing JSON events) |

---

## Codebase Analysis

### What You've Built (Excellent Foundation)

Your current implementation is **production-quality** with:

- **Rust agent manager** with PTY lifecycle (spawn, input, resize, stop/restart)
- **Event streaming** from backend to frontend with real-time output buffers
- **AgentTerminal + AgentTerminalGrid** with resizable layouts and Tokyo Night theming
- **OrchestratorPanel** with agent creation, visibility toggles, and status display
- **Git worktree integration** (list/create/remove/status/diff)

### Component Reusability Matrix

| Component | Status | Reusability | Notes |
|-----------|--------|-------------|-------|
| **Tauri 2 Shell** | ✅ Keep | 100% | Perfect choice, no changes needed |
| **Git Worktree Manager** | ✅ Keep | 100% | Directly applicable to new architecture |
| **GitManager** | ✅ Keep | 100% | Status, diff, stage, commit - all useful |
| **AppState Pattern** | ✅ Keep | 90% | Adapt `AgentHandle` for JSON sessions |
| **Zustand Store Pattern** | ✅ Keep | 80% | Replace `outputBuffers` with `messages` |
| **React + Tailwind** | ✅ Keep | 100% | UI framework unchanged |
| **Resizable Panels** | ✅ Keep | 100% | Layout system unchanged |
| **Tokyo Night Theme** | ✅ Keep | 100% | Aesthetic carries over beautifully |
| **Event System** | ✅ Keep | 90% | Add a structured `agent:event` channel for JSON payloads |
| **AgentManager** | 🔄 Refactor | 70% | Replace PTY/TUI with JSON stream parsing |
| **AgentConfig** | 🔄 Refactor | 80% | Add JSON-mode specific options |
| **AgentPanel** | 🔄 Refactor | 80% | Swap terminal view for ChatPanel behind feature flag |
| **AgentTerminalGrid** | ✅ Keep | 95% | Layout unchanged; update copy to “sessions” |
| **OrchestratorPanel** | 🔄 Refactor | 80% | Same structure, add status indicators |
| **Output Buffers** | ❌ Replace | 0% | Becomes message history |
| **AgentTerminal** | 🔄 Refactor | 40% | Keep as fallback; primary UI becomes ChatPanel |
| **xterm (xterm.js)** | 🔄 Keep (fallback) | 40% | Remove only after stable chat usage |

---

## New Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Frontend: React + TypeScript + Tailwind                        │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  ChatPanel (primary) + AgentTerminal (fallback flag)        ││
│  │  - MessageList: UserMessage, AssistantMessage               ││
│  │  - ToolUseBlock: Read, Write, Bash with status              ││
│  │  - CodeBlock: Syntax highlighted with copy button           ││
│  │  - InputRequestBanner: Prominent "Agent needs input" UI     ││
│  │  - InputBox: Multi-line with send button                    ││
│  └─────────────────────────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  OrchestratorPanel (enhanced)                               ││
│  │  - Agent cards with live status: 🟢 Working 🟡 Input ✅ Done ││
│  │  - Quick navigation to agent needing attention              ││
│  │  - Batch actions (stop all, etc.)                           ││
│  └─────────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────────┤
│  Desktop Shell: Tauri 2 (Rust)                                  │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  AgentManager (refactored)                                  ││
│  │  - spawn_agent() → `claude --output-format stream-json`     ││
│  │  - Parse JSON lines from stdout                             ││
│  │  - Detect status: working, waiting_for_input, completed     ││
│  │  - send_input() → write to stdin                            ││
│  │  - Emit typed events to frontend                            ││
│  └─────────────────────────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  GitManager + WorktreeManager (unchanged)                   ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

**Implementation detail**: keep `AgentPanel` as the header wrapper and switch the body between `ChatPanel` and `AgentTerminal` via a feature flag. `AgentTerminalGrid` continues to manage multi-panel layout.

### Key Insight: Claude Code's JSON Output Mode

Claude Code CLI supports `--output-format stream-json` which outputs structured JSON events instead of TUI rendering:

```bash
claude --output-format stream-json "fix the bug in auth.ts"
```

Outputs events like:
```json
{"type": "message", "role": "assistant", "content": "I'll analyze the auth.ts file..."}
{"type": "tool_use", "id": "toolu_01", "name": "Read", "input": {"file_path": "src/auth.ts"}}
{"type": "tool_result", "tool_use_id": "toolu_01", "content": "...file contents..."}
{"type": "result", "subtype": "success", "cost_usd": 0.05, "duration_ms": 12000}
```

This eliminates the need for:
- ❌ Python sidecar
- ❌ Claude Agent SDK dependency
- ❌ Terminal emulation
- ❌ Custom agent loop implementation

---

## Migration Phases

### Phase 1: JSON Stream Infrastructure (Week 1)

**Goal**: Replace PTY/TUI with JSON stream parsing

#### 1.1 Update AgentManager

```rust
// src-tauri/src/agents/manager.rs
use tokio::process::{Command, Child};
use tokio::io::{AsyncBufReadExt, BufReader};

pub struct AgentHandle {
    pub id: Uuid,
    pub name: String,
    pub status: AgentStatus,
    pub worktree_path: Option<PathBuf>,
    child: Child,
    stdin: Option<ChildStdin>,
}

#[derive(Debug, Clone, Serialize)]
pub enum AgentStatus {
    Idle,
    Starting,
    Working,
    WaitingForInput { prompt: Option<String> },
    Completed { success: bool },
    Error { message: String },
}

impl AgentManager {
    pub async fn spawn_agent(&self, name: String, config: AgentConfig) -> Result<Uuid> {
        let mut cmd = Command::new("claude");
        cmd.arg("--output-format").arg("stream-json");

        if let Some(ref working_dir) = config.working_dir {
            cmd.current_dir(working_dir);
        }

        // Add initial prompt if provided
        if let Some(ref prompt) = config.initial_prompt {
            cmd.arg(prompt);
        }

        cmd.stdin(Stdio::piped())
           .stdout(Stdio::piped())
           .stderr(Stdio::piped());

        let mut child = cmd.spawn()?;
        let stdout = child.stdout.take().unwrap();

        // Spawn task to read JSON lines
        let agent_id = Uuid::new_v4();
        tokio::spawn(read_json_stream(agent_id, stdout, app_handle));

        // Store handle...
    }
}

async fn read_json_stream(
    agent_id: Uuid,
    stdout: ChildStdout,
    app_handle: AppHandle,
) {
    let reader = BufReader::new(stdout);
    let mut lines = reader.lines();

    while let Some(line) = lines.next_line().await? {
        if let Ok(event) = serde_json::from_str::<AgentEvent>(&line) {
            // Detect status changes
            let status = detect_status(&event);

            // Emit to frontend (new structured channel)
            app_handle.emit(&format!("agent:event:{}", agent_id), &event)?;

            if let Some(new_status) = status {
                app_handle.emit("agent:status-changed", &StatusChange {
                    agent_id,
                    status: new_status,
                })?;
            }
        }
    }
}
```

#### 1.2 Define Event Types

```rust
// src-tauri/src/agents/events.rs
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum AgentEvent {
    #[serde(rename = "message")]
    Message {
        role: String,
        content: String,
    },

    #[serde(rename = "tool_use")]
    ToolUse {
        id: String,
        name: String,  // "Read", "Write", "Bash", "Edit", etc.
        input: serde_json::Value,
    },

    #[serde(rename = "tool_result")]
    ToolResult {
        tool_use_id: String,
        content: String,
        is_error: Option<bool>,
    },

    #[serde(rename = "input_request")]
    InputRequest {
        prompt: String,
    },

    #[serde(rename = "result")]
    Result {
        subtype: String,  // "success", "error", "interrupted"
        cost_usd: Option<f64>,
        duration_ms: Option<u64>,
    },

    // Fallback for forward compatibility with new event types
    #[serde(other)]
    Unknown,
}
```

#### 1.3 Test JSON Streaming

- [ ] Spawn agent with `--output-format stream-json`
- [ ] Parse JSON events correctly
- [ ] Detect status transitions (working → waiting → done)
- [ ] Send input to agent via stdin
- [ ] Handle agent completion/error

### Phase 2: Frontend Chat UI (Week 2-3)

**Goal**: Replace xterm.js terminals with chat interface

> **Note**: Extended to 1.5 weeks to account for permission card complexity shown in mockups.

#### 2.1 New Message Types

```typescript
// src/types/messages.ts
export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  role: MessageRole;
  content: ContentBlock[];
  timestamp: Date;
}

export type ContentBlock =
  | TextBlock
  | ToolUseBlock
  | ToolResultBlock;

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;  // 'Read', 'Write', 'Bash', 'Edit'
  input: Record<string, unknown>;
  status: 'running' | 'completed' | 'error';
}

export interface ToolResultBlock {
  type: 'tool_result';
  toolUseId: string;
  content: string;
  isError: boolean;
}
```

#### 2.2 Update Zustand Store

```typescript
// src/stores/agentStore.ts
export type AgentStatus =
  | { type: 'starting' }
  | { type: 'working' }
  | { type: 'waiting_for_input'; prompt: string }
  | { type: 'completed'; success: boolean }
  | { type: 'error'; message: string };

interface AgentState {
  agents: Map<AgentId, AgentInfo>;
  messages: Map<AgentId, Message[]>;
  streamingContent: Map<AgentId, string>;  // Current streaming text
  viewMode: 'terminal' | 'chat'; // Feature flag for fallback
  outputBuffers: Map<AgentId, Uint8Array>; // Keep while terminal mode exists

  // Orchestration helpers
  getAgentsNeedingInput: () => AgentInfo[];
  getWorkingAgents: () => AgentInfo[];
  getCompletedAgents: () => AgentInfo[];
}
```

#### 2.3 New Chat Components

```
src/components/
├── chat/
│   ├── ChatPanel.tsx           # Main container (replaces AgentTerminal)
│   ├── MessageList.tsx         # Scrollable message list
│   ├── MessageBubble.tsx       # Single message (user or assistant)
│   ├── ContentRenderer.tsx     # Renders ContentBlock[]
│   ├── ToolUseCard.tsx         # Tool use with status badge
│   ├── CodeBlock.tsx           # Syntax highlighted code
│   ├── ChatInput.tsx           # Multi-line input with send
│   ├── PermissionCard.tsx      # (NEW) Approve/Deny permission requests
│   ├── InputRequestBanner.tsx  # (NEW) Prominent "needs input" indicator
│   └── QuickResponses.tsx      # (NEW) Context-aware quick response buttons
├── orchestrator/
│   ├── AgentCard.tsx           # Shows status: 🟢🟡✅❌
│   └── StatusBadge.tsx         # Visual status indicator
└── OrchestratorPanel.tsx       # Enhanced with status indicators (stays in root)
```

> **From mockups**: The PermissionCard (v3-input-state.html:780-888) shows structured permission requests with command details, approve/deny buttons. QuickResponses (v3-input-state.html:902-933) shows context-aware buttons like "Yes, proceed", "Skip this step".

**ChatPanel.tsx** (simplified):
```tsx
export function ChatPanel({ agentId }: { agentId: string }) {
  const messages = useAgentMessages(agentId);
  const status = useAgentStatus(agentId);
  const sendMessage = useSendMessage();

  return (
    <div className="flex flex-col h-full bg-tokyo-bg">
      {status.type === 'waiting_for_input' && (
        <InputRequestBanner prompt={status.prompt} />
      )}
      <MessageList messages={messages} />
      <ChatInput
        onSend={(content) => sendMessage(agentId, content)}
        disabled={status.type !== 'waiting_for_input'}
      />
    </div>
  );
}
```

#### 2.4 Remove xterm.js (After Validation)

- [ ] Remove `xterm`, `@xterm/addon-fit`, `@xterm/addon-webgl`
- [ ] Delete `AgentTerminal.tsx` only after chat mode is stable
- [ ] Update `AgentPanel.tsx` to default to `ChatPanel` while keeping a terminal fallback flag

### Phase 3: Orchestration Enhancement (Week 3)

**Goal**: Make multi-agent management effortless

#### 3.1 Status-Aware Orchestrator

```tsx
// src/components/orchestrator/OrchestratorPanel.tsx
export function OrchestratorPanel() {
  const agents = useAgents();
  const needingInput = useAgentsNeedingInput();

  return (
    <div className="flex flex-col h-full">
      {/* Attention section - agents needing input */}
      {needingInput.length > 0 && (
        <section className="border-b border-tokyo-border p-2">
          <h3 className="text-tokyo-orange text-sm font-medium">
            ⚠️ Needs Input ({needingInput.length})
          </h3>
          {needingInput.map(agent => (
            <AgentCard key={agent.id} agent={agent} highlight />
          ))}
        </section>
      )}

      {/* All agents */}
      <section className="flex-1 overflow-y-auto p-2">
        {agents.map(agent => (
          <AgentCard key={agent.id} agent={agent} />
        ))}
      </section>

      {/* Create new agent */}
      <AgentCreationForm />
    </div>
  );
}
```

#### 3.2 Status Badges

```tsx
function StatusBadge({ status }: { status: AgentStatus }) {
  const config = {
    starting: { icon: '⏳', color: 'text-tokyo-fg-dark', label: 'Starting' },
    working: { icon: '🟢', color: 'text-tokyo-green', label: 'Working' },
    waiting_for_input: { icon: '🟡', color: 'text-tokyo-yellow', label: 'Input' },
    completed: { icon: '✅', color: 'text-tokyo-blue', label: 'Done' },
    error: { icon: '❌', color: 'text-tokyo-red', label: 'Error' },
  }[status.type];

  return (
    <span className={`${config.color} text-xs`}>
      {config.icon} {config.label}
    </span>
  );
}
```

#### 3.3 Keyboard Navigation

- `Cmd+1-9` - Switch to agent 1-9
- `Cmd+N` - Focus next agent needing input
- `Cmd+Shift+N` - Create new agent

### Phase 4: Git Integration UI (Week 4)

**Goal**: Surface existing git commands in the UI

#### 4.1 Git Status Panel

```tsx
// src/components/git/GitStatusPanel.tsx
// Shows: branch, staged, unstaged, untracked
// Actions: stage, unstage, commit, view diff
```

#### 4.2 Diff Viewer

```tsx
// src/components/git/DiffViewer.tsx
// Inline diff with syntax highlighting
// Triggered from ToolResultBlock when tool is Write/Edit
```

#### 4.3 Worktree Manager

```tsx
// src/components/git/WorktreePanel.tsx
// List worktrees with assigned agents
// Create/remove worktrees
// Merge completed agent branches
```

---

## Dependency Changes

### Rust (Cargo.toml)

```diff
[dependencies]
  tauri = { version = "2", features = [] }
  tauri-plugin-shell = "2"
  tauri-plugin-store = "2"
  tauri-plugin-fs = "2"
  tokio = { version = "1", features = ["full"] }
  # NOTE: Keep portable-pty until chat mode is validated (feature flag fallback)
  portable-pty = "0.8"
  serde = { version = "1", features = ["derive"] }
  serde_json = "1"
  uuid = { version = "1", features = ["v4", "serde"] }
  chrono = { version = "0.4", features = ["serde"] }
  thiserror = "2"
  tracing = "0.1"
  tracing-subscriber = { version = "0.3", features = ["env-filter"] }
```

> **Change from original plan**: `portable-pty` is retained for terminal fallback mode. Remove only after 2+ weeks of stable chat-mode usage.

### JavaScript (package.json)

```diff
{
  "dependencies": {
    "@tauri-apps/api": "^2.0.0",
    "@tauri-apps/plugin-shell": "^2.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    # NOTE: Keep xterm until chat mode is validated (feature flag fallback)
    "xterm": "^5.3.0",
    "@xterm/addon-fit": "^0.10.0",
    "@xterm/addon-webgl": "^0.18.0",
+   "react-markdown": "^9.0.0",
+   "react-syntax-highlighter": "^15.5.0",
    "react-resizable-panels": "^2.1.0",
    "zustand": "^5.0.0"
  }
}
```

> **Change from original plan**: xterm.js packages are retained for terminal fallback mode. Remove only after chat mode is proven stable.

**Note**: No Python dependencies needed.

---

## File Cleanup

### Files to Delete (AFTER validation period)

```
# DO NOT DELETE immediately - keep as fallback until chat mode is validated
# Target: remove 2+ weeks after stable chat usage
src/components/AgentTerminal.tsx    # Replaced by ChatPanel
src/hooks/useAgentOutput.ts         # Replaced by useAgentMessages (after terminal fallback removal)
```

### Files to Heavily Modify

```
src-tauri/src/agents/manager.rs     # Remove PTY, add JSON stream parsing
src-tauri/src/commands/agent_commands.rs # Emit structured events + new status change events
src/stores/agentStore.ts            # Replace buffers with messages
src/types/agent.ts                  # Update status types + add event payloads
src/utils/agentStatus.ts            # Add waiting/completed status visuals
src/components/AgentPanel.tsx       # Use ChatPanel
src/components/AgentTerminalGrid.tsx # Update copy (terminal → session)
src/components/OrchestratorPanel.tsx # Add status indicators
src/components/index.ts             # Export Chat components
src/hooks/index.ts                  # Export new message hook
src/types/index.ts                  # Export message/event types
```

### New Files to Create

```
src/components/chat/                # Chat UI components
src/types/messages.ts               # Message types
src/hooks/useAgentMessages.ts       # Hook for message/event subscription
src/components/orchestrator/        # Enhanced orchestrator components
```

---

## Migration Checklist

### Phase 0: Verification (BLOCKING) - **COMPLETED 2026-02-04**
- [x] Run `claude --output-format stream-json` with various prompts
- [x] Document all event types in `docs/claude-json-format.md`
- [x] Confirm how input requests are signaled (explicit event vs. heuristic)
  - **Finding**: No explicit `input_request` event. Use `permission_denials` array + `is_error` in tool results
- [x] Confirm how permission prompts appear (separate event type?)
  - **Finding**: Permission denials appear as `user` events with `is_error: true`, plus `result.permission_denials` array
- [x] Make go/no-go decision on architecture
  - **Decision: GO** - Format is viable with minor adjustments to event enum structure
- [x] Define scope: which mockup features are in v1 vs. deferred
  - **v1**: Tool use display, permission handling, status detection, cost tracking
  - **Deferred**: Interactive multi-turn (requires stdin piping), AskUserQuestion handling, subagent tracking

**Phase 0 Artifacts:**
- `docs/claude-json-format.md` - Comprehensive format documentation
- `docs/json-samples/*.jsonl` - Raw captured output samples

### Phase 1: JSON Stream Infrastructure - **COMPLETED 2026-02-04**
- [x] Update `AgentManager` to spawn with `--output-format stream-json` (already done - see `manager.rs:359-361`)
- [x] Implement JSON line parsing in Rust (parse JSONL from stdout instead of raw bytes)
  - See `manager.rs:start_json_output_reader()` - dual emission pattern
- [x] Define `AgentEvent` enum matching **actual** Claude Code output:
  - Top-level: `system`, `assistant`, `user`, `result` (see `docs/claude-json-format.md`)
  - Nested: `tool_use`, `tool_result`, `text` in content arrays
  - See `src-tauri/src/agents/events.rs` for full type definitions
- [x] Implement status detection:
  - WORKING: On `assistant` events
  - WAITING_FOR_PERMISSION: When `result.permission_denials` non-empty
  - COMPLETED: When `result` event with empty `permission_denials`
  - See `manager.rs:update_status_from_event()`
- [ ] Handle stdin for sending input (for permission approval flow) - **Deferred to Phase 2**
- [x] Emit structured `agent:event` payloads; keep `agent:output` for terminal fallback
  - `agent:event` - parsed JSON events
  - `agent:status-changed` - status transitions with permission denials
  - `agent:output` - raw bytes for terminal fallback
- [x] **Add feature flag for terminal vs. chat mode** (keep fallback)
  - `OutputMode` enum: `terminal` | `json` in `AgentConfig`
  - `viewMode` state in Zustand store
- [x] ~~Remove `portable-pty` dependency~~ → Kept for terminal fallback (dual emission)
- [x] Test: spawn agent, receive events, detect completion
  - Verified: `cargo check`, `cargo clippy`, `npm run lint`, `tsc --noEmit`, `cargo build`

**Phase 1 Artifacts:**
- `src-tauri/src/agents/events.rs` - Rust event type definitions
- `src/types/events.ts` - TypeScript event type definitions
- `src/stores/agentStore.ts` - Event listeners for `agent:event`, `agent:status-changed`

### Phase 2: Chat UI — COMPLETED 2026-02-07
- [x] Define `Message` and `ContentBlock` types
- [x] Update Zustand store for messages
- [x] Update `AgentStatus` types and `agentStatus` helpers for waiting/completed
- [x] Create `ChatPanel` component
- [x] Create `MessageList` and `MessageBubble`
- [x] Create `ToolUseCard` with status
- [x] Create `CodeBlock` with syntax highlighting (prismjs)
- [x] Create `ChatInput` component
- [x] Create `InputRequestBanner` for attention
- [x] **(NEW) Create `PermissionCard` component** (approve/deny with command details)
- [x] **(NEW) Create `QuickResponses` component** (context-aware quick response buttons)
- [x] **(NEW) Implement permission event detection** (based on Phase 0 findings)
- [x] Add view mode toggle in AgentPanel header (chat/terminal)
- [x] Export chat components from main components index
- [ ] ~~Remove xterm.js dependencies~~ (`xterm`, `@xterm/addon-fit`, `@xterm/addon-webgl`) → Defer until stable
- [ ] Test: full chat interaction including permission prompts

### Phase 3: Orchestration Enhancement — COMPLETED 2026-02-07
- [x] Add `getStatusCategory()` to `agentStatus.ts` for grouped display (needs_input / working / other)
- [x] Create `StatusBadge` component — colored icon badge with status-appropriate SVG icons
- [x] Create `AgentCard` component — rich card with badge, name, status label, stop button
- [x] Refactor `OrchestratorPanel` with grouped sections ("Needs Input", "Working", "Other") + "Stop All" button
- [x] Update V3 `LeftSidebar` with pinned "Needs Input" section at top of threads list
- [x] Create `useKeyboardShortcuts` hook — `Cmd+1-9` switch agents, `Cmd+J` next needing input, `Cmd+Shift+N` spawn
- [x] Integrate keyboard shortcuts in `App.tsx`
- [x] Export new components and hooks from barrel files
- [x] Add `@keyframes spin` animation for StatusBadge spinner
- [x] Add `--dangerously-skip-permissions` flag to both terminal and JSON agent spawn modes
- [x] Add markdown rendering for assistant messages (`react-markdown` + `remark-gfm` + existing `CodeBlock`)
- [x] Test: `tsc --noEmit` clean, `npm run lint` clean, `cargo clippy` clean

### Phase 4: Git UI — COMPLETED 2026-02-07
- [x] Create `GitPanel` (tabbed container with Changes/Worktrees tabs, header, branch info)
- [x] Create `DiffViewer` component (unified diff with line numbers, color-coded additions/deletions)
- [x] Create `WorktreeTab` (list/create/remove worktrees)
- [x] Create `ChangesTab` with `ChangeSection` (staged/unstaged/untracked file groups)
- [x] Create `CommitForm` (commit message + Cmd+Enter shortcut)
- [x] Create `FileStatusBadge` + `FileItem` components
- [x] Create `gitStore.ts` Zustand store wrapping all Tauri git commands
- [x] Create `useGitPolling` hook (auto-refresh every 5s)
- [x] Create `gitHelpers.ts` utility functions (status styles, diff parser)
- [x] Wire `GitPanel` into V3 `RightSidebar`
- [x] Test: `tsc --noEmit` clean, `npm run lint` clean, `cargo clippy` clean

---

## Risk Mitigation

### Risk: Claude Code JSON Format Changes (HIGH)

The `--output-format stream-json` output format may change between versions.

**Mitigation**:
1. Pin Claude Code version in documentation
2. Add version detection on startup
3. Design event parsing to be resilient to unknown fields
4. **NEW: Document actual format in a `docs/claude-json-format.md` file with examples**

### Risk: Input Detection Complexity (CRITICAL)

Detecting when an agent needs input may require parsing specific event patterns. This is the **highest-risk item** because the entire orchestration UX depends on it.

**Mitigation**:
1. **MANDATORY: Capture all input scenarios before Phase 1:**
   - Permission prompts (bash commands, file writes)
   - Y/N confirmations
   - Multi-choice questions
   - Free-form input requests
2. Test with various scenarios (permission prompts, clarification questions)
3. Add fallback "send input anyway" button (always visible, not hidden)
4. Document known input request patterns
5. **NEW: Implement input timeout detection** - if no events for 5+ seconds after tool_result, assume waiting
6. **NEW: Add stderr monitoring** - some prompts may come via stderr

### Risk: Migration Scope Creep (MEDIUM)

**Mitigation**:
1. **Phase 1 is shippable alone** - JSON streaming works with basic logging UI
2. **Feature-freeze current app** - No new terminal features during migration
3. **Skills system moved to post-migration** - Not part of this plan

### Risk: Mockup-Implementation Gap (NEW - MEDIUM)

The v3 mockups show features not explicitly planned:
- Thread/project hierarchy with collapsible sections
- Automations and Skills nav items
- Quick response buttons with context-aware options
- Diff stats in title bar aggregated across agents

**Mitigation**:
1. Treat mockups as target vision, not Phase 1 requirements
2. Create separate "v2 Features" document for post-migration enhancements
3. Explicitly mark which mockup features are in/out of scope for each phase

---

## Mockup Feature Scope

The v3 mockups show a complete vision. Not all features are in v1 scope.

### In Scope (v1 Migration)

| Feature | Mockup Reference | Phase |
|---------|------------------|-------|
| Chat message bubbles | v3-chat.html:605-678 | Phase 2 |
| Tool use cards (Read, Write, Edit, Bash) | v3-chat.html:679-756 | Phase 2 |
| Status dot (working/waiting) | v3-chat.html:541-555 | Phase 2 |
| Permission cards with approve/deny | v3-input-state.html:780-888 | Phase 2 |
| Input request banner | v3-input-state.html:598-633 | Phase 2 |
| Quick response buttons | v3-input-state.html:902-933 | Phase 2 |
| Agent status badges in sidebar | v3-chat.html:451-477 | Phase 3 |
| Needs input highlighting | v3-chat.html:447-449 | Phase 3 |
| Streaming indicator | v3-chat.html:759-787 | Phase 2 |

### Deferred (Post-v1)

| Feature | Mockup Reference | Reason |
|---------|------------------|--------|
| Project/thread hierarchy | v3-chat.html:234-305 | Requires data model design |
| Automations nav item | v3-chat.html:1239 | Not defined |
| Skills nav item | v3-chat.html:1244 | Skills system is post-migration |
| Diff stats in title bar | v3-chat.html:144-160 | Aggregation logic needed |
| Branch sync status (↑2 ↓0) | v3-chat.html:986-994 | Git integration enhancement |
| History and Branches tabs | v3-chat.html:1458-1459 | Git panel v2 |

---

## Success Criteria

After migration, you should be able to:

- ✅ Start 5+ agents working on different tasks simultaneously
- ✅ See at-a-glance which agents are working, waiting, or done
- ✅ Get notified immediately when an agent needs input
- ✅ Navigate between agents with keyboard shortcuts
- ✅ See tool use (Read, Write, Bash) with clear status
- ✅ View code with syntax highlighting
- ✅ Send input to agents when prompted
- ✅ Stop agents gracefully
- ✅ No xterm.js rendering glitches

---

## Timeline Summary

| Phase | Duration | Deliverable |
|-------|----------|-------------|
| **Phase 0: Verification** | 3-5 days | Document actual JSON format, validate input detection, decision on scope |
| Phase 1: JSON Infrastructure | 1 week | Agent spawning with JSON output, event parsing |
| Phase 2: Chat UI | 1.5 weeks | Chat interface, message rendering, **permission cards** |
| Phase 3: Orchestration | 1 week | Status indicators, multi-agent management |
| Phase 4: Git UI | 1 week | Git panels integrated |
| **Buffer** | 3-5 days | Integration issues, edge cases, polish |

**Total: ~6 weeks** (realistic estimate accounting for unknowns)

### Timeline Notes

- **Phase 0 is non-negotiable** - Do not skip verification. If JSON format doesn't match assumptions, Phase 1 design changes.
- **Phase 2 extended** - Original estimate didn't account for permission card UI complexity shown in mockups.
- **Buffer added** - Integration between JSON parsing and UI rendering will surface edge cases.
- **Thread hierarchy deferred** - Project/thread organization (shown in mockups) is post-v1 scope.

---

## Next Steps

### Immediate (Before Any Code Changes)

1. **Verify JSON output format** - Run the following and save outputs:
   ```bash
   # Basic conversation
   claude --output-format stream-json "hello" > docs/json-samples/basic.jsonl

   # File operations
   claude --output-format stream-json "read package.json" > docs/json-samples/read.jsonl

   # Permission prompt (CRITICAL)
   claude --output-format stream-json "run npm install lodash" > docs/json-samples/permission.jsonl

   # Multi-turn with input
   echo "yes" | claude --output-format stream-json "create a test file, then ask me what to name it"
   ```

2. **Document actual event types** - Create `docs/claude-json-format.md` with:
   - All observed event types and their fields
   - How input requests are signaled (or if they're NOT signaled)
   - Any events not covered in this plan

3. **Go/No-Go Decision** - Based on findings:
   - If `input_request` events exist: proceed as planned
   - If no explicit input events: design heuristic detection (timeout-based, stderr monitoring)
   - If format is radically different: revise Phase 1 scope

### After Verification

4. **Start Phase 1** - Update AgentManager to use JSON streaming
5. **Build UI in parallel** - Chat components can be developed with mock data while backend is updated
6. **Implement terminal fallback toggle** - Keep xterm.js accessible via settings/feature flag
