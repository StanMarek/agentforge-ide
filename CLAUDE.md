# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**AgentForge** is a high-performance desktop IDE for orchestrating multiple AI coding agents (Claude Code instances) in parallel. Built with Tauri 2.0 (Rust backend) and React (TypeScript frontend). Agents run via `claude --output-format stream-json` and output is rendered as a structured chat UI.

## Build & Development Commands

```bash
# Install frontend dependencies
npm install

# Run in development mode (starts Vite dev server + Rust backend)
cargo tauri dev

# Build for production
cargo tauri build

# Rust checks
cargo clippy
cargo fmt

# Frontend checks
npm run lint          # ESLint
npm run lint:fix      # ESLint with auto-fix
npm run format        # Prettier write
npm run format:check  # Prettier check only

# Frontend only (no Rust backend)
npm run dev           # Vite dev server
npm run build         # tsc + vite build
npm run preview       # Preview production build
```

## Commit Convention

Use gitmoji in commit messages:
- ✨ `:sparkles:` - New feature
- 🐛 `:bug:` - Bug fix
- 📝 `:memo:` - Documentation
- ♻️ `:recycle:` - Refactor
- 🔧 `:wrench:` - Configuration
- 🎉 `:tada:` - Initial commit

Branching strategy:
- `main` - production branch
- `dev` - development branch
- `feature/*` - feature branches
- `bugfix/*` - bugfix branches

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│  React Frontend (WebView)                                        │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  V3 Layout: LeftSidebar | MainChat | RightSidebar          │  │
│  │  Legacy:    AgentTerminalGrid | OrchestratorPanel          │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │  ChatPanel (primary) + AgentTerminal (xterm.js fallback)   │  │
│  │  - MessageList → MessageBubble, ToolUseCard, CodeBlock     │  │
│  │  - PermissionCard, QuickResponses, InputRequestBanner      │  │
│  │  - MarkdownRenderer (react-markdown + prismjs)             │  │
│  └────────────────────────────────────────────────────────────┘  │
│                          Tauri IPC                                │
├──────────────────────────────────────────────────────────────────┤
│  Rust Backend (Tauri Core)                                       │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────────────────┐ │
│  │ AgentManager  │ │ SessionStore │ │ WorkspaceManager         │ │
│  │ (JSON stream  │ │ (persistence)│ │ (Git Worktrees)          │ │
│  │  + PTY dual)  │ │              │ │                          │ │
│  └──────────────┘ └──────────────┘ └──────────────────────────┘ │
│  ┌──────────────────────────────────────────────────────────────┐│
│  │  Process Pool (tokio)                                        ││
│  │  JSON mode: claude --output-format stream-json (stdout JSONL)││
│  │  PTY mode:  portable-pty (terminal fallback)                 ││
│  └──────────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
agentforge/
├── src-tauri/                           # Rust backend
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs                      # Entry point
│       ├── lib.rs                       # Library root, Tauri builder setup
│       ├── state.rs                     # AppState (sessions + workspace)
│       ├── agents/
│       │   ├── manager.rs              # AgentManager: spawn, stop, I/O, JSON parsing
│       │   ├── events.rs              # Claude JSON event types (system, assistant, user, result)
│       │   └── session.rs             # Session persistence (SessionData, SessionMetadata)
│       ├── commands/
│       │   ├── agent_commands.rs      # spawn, stop, restart, input, resize, status, list
│       │   ├── git_commands.rs        # git status, diff, stage, unstage, commit
│       │   └── workspace_commands.rs  # worktree CRUD
│       ├── git/
│       │   └── manager.rs             # GitManager
│       └── workspace/
│           ├── worktree.rs            # Git worktree management
│           └── types.rs               # WorkspaceInfo type
├── src/                                 # React frontend
│   ├── App.tsx                          # Main layout, error boundary, UI mode toggle
│   ├── main.tsx
│   ├── types/
│   │   ├── agent.ts                    # AgentId, AgentStatus, OutputMode, AgentConfig
│   │   ├── events.ts                   # ClaudeEvent, SystemEvent, AssistantEvent, etc.
│   │   └── messages.ts                 # ChatMessage, ToolUseBlock, MessageContent
│   ├── components/
│   │   ├── AgentTerminal.tsx           # xterm.js wrapper (terminal fallback)
│   │   ├── AgentPanel.tsx              # Agent view with header + view mode toggle
│   │   ├── AgentTerminalGrid.tsx       # Grid layout for multiple agents
│   │   ├── OrchestratorPanel.tsx       # Agent management sidebar
│   │   ├── chat/
│   │   │   ├── ChatPanel.tsx           # Main chat interface container
│   │   │   ├── ChatInput.tsx           # User input component
│   │   │   ├── MessageList.tsx         # Message display list
│   │   │   ├── MessageBubble.tsx       # Individual message rendering
│   │   │   ├── ToolUseCard.tsx         # Tool execution card with status
│   │   │   ├── CodeBlock.tsx           # Syntax-highlighted code (prismjs)
│   │   │   ├── MarkdownRenderer.tsx    # Markdown → React (react-markdown + remark-gfm)
│   │   │   ├── PermissionCard.tsx      # Permission approve/deny card
│   │   │   ├── QuickResponses.tsx      # Quick response buttons (yes/no/approve)
│   │   │   └── InputRequestBanner.tsx  # "Agent needs input" banner
│   │   ├── orchestrator/
│   │   │   ├── AgentCard.tsx           # Agent status card
│   │   │   └── StatusBadge.tsx         # Visual status indicator
│   │   └── v3/
│   │       ├── V3Shell.tsx             # V3 three-panel layout container
│   │       ├── TitleBar.tsx            # Top title bar
│   │       ├── LeftSidebar.tsx         # Agent/thread list sidebar
│   │       ├── MainChat.tsx            # Central chat area
│   │       └── RightSidebar.tsx        # Right sidebar
│   ├── stores/
│   │   └── agentStore.ts              # Zustand: agents, events, permissions, view modes
│   ├── hooks/
│   │   ├── useTauriEvents.ts          # Event listener setup/teardown
│   │   ├── useAgentOutput.ts          # Output subscription hook
│   │   ├── useAgentMessages.ts        # Events → ChatMessage conversion
│   │   └── useKeyboardShortcuts.ts    # Global keyboard shortcuts
│   ├── utils/
│   │   ├── eventConverter.ts          # ClaudeEvent → ChatMessage[] converter
│   │   ├── agentStatus.ts            # Status helpers, getStatusCategory()
│   │   ├── agentThreads.ts           # Thread-related utilities
│   │   └── toolStyles.ts             # Tool styling utilities
│   └── styles/
│       └── prism-agentforge.css       # Prism.js syntax highlighting theme
├── docs/
│   ├── claude-json-format.md          # Claude --output-format stream-json documentation
│   ├── json-samples/                  # Captured JSON output samples
│   ├── plans/                         # Implementation plans
│   └── archive/                       # Archived design artifacts & completed plans
│       ├── design/                    # HTML mockups, SVGs
│       └── plans/                     # Completed phase plans
└── package.json
```

## Key Patterns

### Agent Output Modes
Agents support two output modes (`OutputMode` in `AgentConfig`):
- **`json`** (primary): `claude --output-format stream-json` — structured JSONL on stdout, parsed into `ClaudeEvent` types
- **`terminal`** (fallback): Traditional PTY via `portable-pty` — raw bytes rendered in xterm.js

The backend uses **dual emission**: JSON events are emitted on `agent:event` while raw bytes are simultaneously emitted on `agent:output` for terminal fallback.

### Event System
- `agent:event` — Structured `ClaudeEvent` payloads (system, assistant, user, result)
- `agent:output` — Raw PTY bytes (for terminal mode)
- `agent:spawned` — Agent started
- `agent:stopped` — Agent terminated
- `agent:restarted` — Agent restarted
- `agent:status-changed` — Status transition with permission denial data

### Status Detection
Status is derived from JSON events in `manager.rs:update_status_from_event()`:
- **Working**: On `assistant` events
- **WaitingForPermission**: When `result.permission_denials` is non-empty
- **Completed**: When `result` event with empty `permission_denials`

### Frontend State (Zustand - `agentStore.ts`)
Key state slices:
- `agentEvents: Map<AgentId, ClaudeEvent[]>` — parsed JSON events per agent
- `pendingPermissions: Map<AgentId, PermissionDenial[]>` — permission requests awaiting response
- `agentViewModes: Map<AgentId, ViewMode>` — terminal vs chat per agent
- `sentMessages: Map<AgentId, SentMessage[]>` — user-sent messages
- `activeAgentId` — currently focused agent

### Frontend-Backend Communication
- Use `invoke()` from `@tauri-apps/api/core` for commands
- Use `listen()` from `@tauri-apps/api/event` for streaming events

### UI Modes
- **Legacy mode** (default): `AgentTerminalGrid` + `OrchestratorPanel` sidebar
- **V3 mode**: Three-panel chat layout (`V3Shell` with `LeftSidebar | MainChat | RightSidebar`), set via `VITE_UI_MODE` env var

### Agent Lifecycle
```rust
// Spawn: start claude process, begin JSON/PTY output reader, emit agent:spawned
manager.spawn_agent(name, config) -> Uuid

// Input: write to stdin (JSON mode) or PTY master (terminal mode)
manager.send_input(agent_id, input)

// Stop: SIGTERM to process, update status, emit agent:stopped
manager.stop_agent(agent_id)
```

### Keyboard Shortcuts
- `Cmd+1-9` — Switch to agent 1-9
- `Cmd+J` — Focus next agent needing input
- `Cmd+Shift+N` — Spawn new agent

## UI Reference Files

Archived in `docs/archive/design/`:

- `agentforge-mockup-v3-chat.html` — V3 chat layout design (primary)
- `agentforge-mockup-v3-input-state.html` — Permission cards, input states
- `agentforge-mockup-v2.html` — Legacy terminal grid design
- `agentforge-states.html` — Component state variations
- `agentforge-git-components.html` — Git panel design
- `agentforge-architecture.svg` — Architecture diagram
- `app-icon.svg` — Application icon

## Technology Stack

| Layer | Technology |
|-------|------------|
| Desktop Framework | Tauri 2.0 |
| Frontend | React 19, TypeScript, Vite 6 |
| Terminal (fallback) | xterm.js with WebGL addon |
| Chat Rendering | react-markdown, remark-gfm, prismjs |
| State (Frontend) | Zustand |
| Backend Runtime | Tokio |
| PTY Management | portable-pty |
| Styling | Tailwind CSS 4 |
| Layout | react-resizable-panels |

## Project Management

- Project tracked in vibe-kanban MCP (project: `agentic-ide`, id: `e8f629c4-c1bb-46ba-a60c-864690320d99`)
- Migration plan: `docs/archive/plans/2026-02-migration-plan.md` (Phases 0-4 complete)
- Original plan: `docs/archive/plans/agent-orchestrator-phase1-plan.md`
- JSON format docs: `docs/claude-json-format.md`

## !IMPORTANT!
- When you are not sure about something, ask me!
- Always check the project plan before starting to implement something!
- Always checkout the latest code from the repository before starting to implement something!
- Always work on the specific branch that is assigned to you!
