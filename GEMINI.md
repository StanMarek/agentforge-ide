# GEMINI.md: Project AgentForge

This document provides a comprehensive overview of the "AgentForge" project, intended as an instructional context for AI-driven development.

## 1. Project Overview

**AgentForge** is a desktop IDE designed for orchestrating multiple AI coding agents in parallel. It aims to provide a unified, high-performance workspace for managing AI-assisted software development, drawing inspiration from tools like Cursor 2.0 but built on a more performant technology stack.

### Core Technologies

| Layer | Technology |
|-------|------------|
| **Desktop Framework** | **Tauri 2.0** (Rust backend). Prioritizes performance and low memory usage. |
| **Frontend** | **React 19**, **TypeScript**, **Vite 6**. |
| **Terminal** | **xterm.js** with WebGL addon. |
| **Styling** | **Tailwind CSS 4**. |
| **Layout** | **react-resizable-panels**. |
| **Backend Runtime** | **Rust** with **Tokio** async runtime. |
| **PTY Management** | **portable-pty**. |
| **State Management** | **Zustand** (Frontend), `Arc<RwLock<AppState>>` (Backend). |
| **IPC** | Tauri's built-in `invoke` (commands) and `emit` (events) system. |

### Architecture

The application follows a standard Tauri setup:

- A **Rust backend** (Tauri Core) is responsible for all heavy lifting:
    - **Agent Manager**: Spawning, managing, and terminating AI agent processes (e.g., `claude-cli`).
    - **Process Pool**: Handling PTY (pseudo-terminal) creation and I/O streams for each agent using `tokio` and `portable-pty`.
    - **Workspace Manager**: Managing separate `git worktrees` for each agent to allow for isolated, parallel development.
    - **Session Store**: Persisting agent configurations and session data.
- A **React frontend** serves as the user interface, rendered in a WebView:
    - **Agent Panels**: Each hosting an `xterm.js` instance to display the output of a single AI agent.
    - **Orchestrator Panel**: A central dashboard to create, monitor, and manage the fleet of agents.
    - **Git Integration UI**: A dedicated panel for source control, showing file status, diffs, commit history, and branch information.

The design mockups (`docs/archive/design/agentforge-mockup-v2.html`, `docs/archive/design/agentforge-states.html`, `docs/archive/design/agentforge-git-components.html`) provide a detailed visual reference for the UI and UX.

## 2. Building and Running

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

## 3. Development Conventions

### Directory Structure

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

### Commit Convention

Use gitmoji in commit messages:
- 🎉 `:tada:` - Initial commit
- ✨ `:sparkles:` - New feature
- 🐛 `:bug:` - Bug fix
- 📝 `:memo:` - Documentation
- ♻️ `:recycle:` - Refactor
- 🔧 `:wrench:` - Configuration

**Branching strategy:**
- `main` - production branch
- `dev` - development branch
- `feature/*` - feature branches
- `bugfix/*` - bugfix branches

### Key Patterns

#### Backend State Management
- Use `Arc<RwLock<AppState>>` for shared state across async tasks.
- Agent operations are async via `tokio`.
- PTY output is streamed to frontend via Tauri events.

#### Frontend-Backend Communication
- Use `invoke()` from `@tauri-apps/api/core` for commands.
- Use `listen()` from `@tauri-apps/api/event` for streaming events.
- Event names: `agent:output`, `agent:spawned`, `agent:stopped`, `git:status-changed`.

#### Agent Lifecycle
```rust
// Spawn: create PTY, start output reader task, emit event
manager.spawn_agent(name, config) -> Uuid

// Input: write to PTY master
manager.send_input(agent_id, input)

// Stop: SIGTERM to process, update status
manager.stop_agent(agent_id)
```

### Coding Style & Tooling

- **Rust**: Code should be formatted with `rustfmt` and checked with `clippy`.
- **TypeScript/React**: Code should be formatted with `prettier` and linted with `eslint`.
- **UI/UX**: All UI development should adhere to the visual and component states defined in:
    - `docs/archive/design/agentforge-mockup-v2.html` (Primary UI Mockup)
    - `docs/archive/design/agentforge-states.html` (Component States)
    - `docs/archive/design/agentforge-git-components.html` (Git UI Components)

## 4. Project Management

- **Tracker**: vibe-kanban MCP (project: `agentic-ide`, id: `e8f629c4-c1bb-46ba-a60c-864690320d99`)
- **Plan**: `docs/archive/plans/agent-orchestrator-phase1-plan.md`
- **Tasks**: Use `mcp__vibe_kanban__list_tasks` to see current tickets.