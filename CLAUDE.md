# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**AgentForge** is a high-performance desktop IDE for orchestrating multiple AI coding agents (Claude Code instances) in parallel. Built with Tauri 2.0 (Rust backend) and React (TypeScript frontend).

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
npm run lint
npm run format
```

## Commit Convention

Use gitmoji in commit messages:
- 🎉 `:tada:` - Initial commit
- ✨ `:sparkles:` - New feature
- 🐛 `:bug:` - Bug fix
- 📝 `:memo:` - Documentation
- ♻️ `:recycle:` - Refactor
- 🔧 `:wrench:` - Configuration

Branching strategy:
- `main` - production branch
- `dev` - development branch
- `feature/*` - feature branches
- `bugfix/*` - bugfix branches

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (WebView)                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────┐  │
│  │ Agent 1  │ │ Agent 2  │ │ Agent N  │ │  Orchestrator  │  │
│  │ Terminal │ │ Terminal │ │ Terminal │ │     Panel      │  │
│  │ (xterm)  │ │ (xterm)  │ │ (xterm)  │ │                │  │
│  └──────────┴─┴──────────┴─┴──────────┴─┴────────────────┘  │
│                         Tauri IPC                            │
├──────────────────────────────────────────────────────────────┤
│                    Rust Backend (Tauri Core)                 │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐│
│  │ Agent       │ │ Session     │ │ Workspace Manager       ││
│  │ Manager     │ │ Store       │ │ (Git Worktrees)         ││
│  └─────────────┘ └─────────────┘ └─────────────────────────┘│
│  ┌──────────────────────────────────────────────────────────┐│
│  │              Process Pool (tokio + portable-pty)          ││
│  │   [Claude 1 PTY] [Claude 2 PTY] [Claude N PTY]           ││
│  └──────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
agentforge/
├── src-tauri/                    # Rust backend
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs               # Entry point, Tauri builder setup
│       ├── state.rs              # AppState, AgentHandle, AgentStatus
│       ├── agents/
│       │   ├── manager.rs        # AgentManager: spawn, stop, resize, I/O
│       │   └── session.rs        # Session persistence
│       ├── commands/
│       │   ├── agent_commands.rs # Tauri commands for agent operations
│       │   ├── git_commands.rs   # Tauri commands for git operations
│       │   └── workspace_commands.rs
│       ├── git/
│       │   └── manager.rs        # GitManager: status, diff, stage, commits
│       └── workspace/
│           └── worktree.rs       # Git worktree management
├── src/                          # React frontend
│   ├── App.tsx                   # Main layout with PanelGroup
│   ├── main.tsx
│   ├── components/
│   │   ├── AgentTerminal.tsx     # xterm.js wrapper
│   │   ├── AgentPanel.tsx        # Single agent view with header
│   │   ├── OrchestratorPanel.tsx # Agent creation/management sidebar
│   │   └── git/                  # Git UI components
│   ├── stores/
│   │   ├── agentStore.ts         # Zustand: agents, spawn, stop, I/O
│   │   └── gitStore.ts           # Zustand: git status, diff, staging
│   └── hooks/
│       └── useTauriEvents.ts     # Event listener setup
└── package.json
```

## Key Patterns

### Backend State Management
- Use `Arc<RwLock<AppState>>` for shared state across async tasks
- Agent operations are async via tokio
- PTY output is streamed to frontend via Tauri events

### Frontend-Backend Communication
- Use `invoke()` from `@tauri-apps/api/core` for commands
- Use `listen()` from `@tauri-apps/api/event` for streaming events
- Event names: `agent:output`, `agent:spawned`, `agent:stopped`, `git:status-changed`

### Agent Lifecycle
```rust
// Spawn: create PTY, start output reader task, emit event
manager.spawn_agent(name, config) -> Uuid

// Input: write to PTY master
manager.send_input(agent_id, input)

// Stop: SIGTERM to process, update status
manager.stop_agent(agent_id)
```

## UI Reference Files

- `agentforge-mockup-v2.html` - Primary UI design
- `agentforge-states.html` - Component state variations
- `agentforge-git-components.html` - Git panel design

## Technology Stack

| Layer | Technology |
|-------|------------|
| Desktop Framework | Tauri 2.0 |
| Frontend | React 19, TypeScript, Vite 6 |
| Terminal | xterm.js with WebGL addon |
| State (Frontend) | Zustand |
| Backend Runtime | Tokio |
| PTY Management | portable-pty |
| Styling | Tailwind CSS 4 |
| Layout | react-resizable-panels |

## Project Management

- Project tracked in vibe-kanban MCP (project: `agentic-ide`, id: `e8f629c4-c1bb-46ba-a60c-864690320d99`)
- Implementation plan: `AGENT_ORCHESTRATOR_PHASE1_PLAN.md`
- Use `mcp__vibe_kanban__list_tasks` to see current tickets

## !IMPORTANT!
- When you are not sure about something, ask me!
- Always check the project plan before starting to implement something!
- Always checkout the latest code from the repository before starting to implement something!
- Always work on the specific branch that is assigned to you!