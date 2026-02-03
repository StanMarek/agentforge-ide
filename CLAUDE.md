# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**AgentForge** is a worktree-centric IDE for orchestrating AI coding agents. Built with Tauri 2.0 (Rust backend) and React (TypeScript frontend). Agents run in external Ghostty terminal windows while the main UI focuses on code review and worktree management.

## Build & Development Commands

```bash
# Install frontend dependencies
npm install

# Run in development mode (starts Vite dev server + Rust backend)
cargo tauri dev

# Build for production
cargo tauri build

# Rust checks
cd src-tauri && cargo clippy
cd src-tauri && cargo fmt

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
- `master` - production branch
- `feature/*` - feature branches
- `bugfix/*` - bugfix branches

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     AgentForge App Window                        │
├─────────────┬───────────────────────────────────────────────────┤
│  Sidebar    │              Main Content Area                     │
│             │                                                    │
│ ┌─────────┐ │  ┌──────────────────────────────────────────────┐ │
│ │ Project │ │  │  Code Review / Diff Viewer                   │ │
│ │ Header  │ │  │  - File tree with change indicators          │ │
│ └─────────┘ │  │  - Unified diff view with syntax highlighting│ │
│             │  │  - Stage/unstage controls                    │ │
│ ┌─────────┐ │  │  - Commit panel                              │ │
│ │Worktrees│ │  └──────────────────────────────────────────────┘ │
│ │ List    │ │                                                    │
│ │         │ │  External Ghostty Windows:                         │
│ │ [feat-a]│ │  ┌──────────┐ ┌──────────┐                        │
│ │  ├ Agent│ │  │ Claude   │ │ Claude   │                        │
│ │  └ Diff │ │  │ Agent 1  │ │ Agent 2  │                        │
│ │         │ │  └──────────┘ └──────────┘                        │
│ │ [feat-b]│ │                                                    │
│ │  └ Ready│ │                                                    │
│ └─────────┘ │                                                    │
│             │                                                    │
│ ┌─────────┐ │                                                    │
│ │ + New   │ │                                                    │
│ │Worktree │ │                                                    │
│ └─────────┘ │                                                    │
└─────────────┴───────────────────────────────────────────────────┘
```

## Directory Structure

```
agentforge/
├── src-tauri/                    # Rust backend
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs               # Entry point
│       ├── lib.rs                # Tauri builder setup, command registration
│       ├── state.rs              # AppState, Project, ManagedWorktree
│       ├── agents/
│       │   ├── mod.rs
│       │   └── manager.rs        # AgentManager: Ghostty spawning, lifecycle
│       ├── commands/
│       │   ├── mod.rs
│       │   ├── agent_commands.rs # Agent spawn/stop commands
│       │   ├── git_commands.rs   # Git status, diff, stage, commit
│       │   ├── project_commands.rs # Project open/close, requirements check
│       │   └── workspace_commands.rs # Worktree CRUD, merge
│       ├── git/
│       │   └── manager.rs        # GitManager: status, diff, stage
│       └── workspace/
│           ├── mod.rs
│           └── worktree.rs       # Git worktree utilities
├── src/                          # React frontend
│   ├── App.tsx                   # Main layout with PanelGroup
│   ├── main.tsx
│   ├── components/
│   │   ├── Sidebar/
│   │   │   ├── index.tsx         # Combined sidebar component
│   │   │   ├── ProjectHeader.tsx # Project info, open/close
│   │   │   ├── WorktreeList.tsx  # Worktree list with actions
│   │   │   └── NewWorktreeForm.tsx # Create worktree dialog
│   │   ├── CodeReview/
│   │   │   ├── index.tsx         # CodeReview wrapper
│   │   │   ├── DiffViewer.tsx    # Main diff display
│   │   │   ├── DiffFileTree.tsx  # Changed files tree
│   │   │   └── CommitPanel.tsx   # Commit message + button
│   │   └── index.ts
│   ├── stores/
│   │   └── projectStore.ts       # Zustand: project, worktrees, agents, git
│   ├── hooks/
│   │   └── index.ts
│   └── types/
│       ├── index.ts
│       └── project.ts            # Project, Worktree, Agent types
└── package.json
```

## Key Patterns

### Backend State Management
- `AppState` holds project, worktrees, and agent manager
- Agent operations spawn external Ghostty windows (not embedded PTY)
- Events emitted for agent:spawned, agent:stopped

### Frontend-Backend Communication
- Use `invoke()` from `@tauri-apps/api/core` for commands
- Use `listen()` from `@tauri-apps/api/event` for events
- Event names: `agent:spawned`, `agent:stopped`

### Worktree Lifecycle
```
Create Worktree → Start Agent → Agent Works → Review Changes → Commit → Merge
     ↓                ↓              ↓             ↓           ↓        ↓
  git worktree    Ghostty +      Changes in    DiffViewer   CommitPanel  merge_worktree
     add          Claude Code    worktree       shows diff    commit      cleans up
```

### Agent Spawning (Ghostty)
```rust
// Spawn Claude Code in Ghostty window
manager.spawn_agent_in_ghostty(name, worktree_id, config) -> Uuid

// Stop agent (sends SIGTERM to Ghostty process)
manager.stop_agent(agent_id)
```

## Constraints

- **Terminal**: Only Ghostty is supported (no embedded terminals)
- **Agent**: Only Claude Code is supported (for now)
- **Platform**: macOS-first (Tauri handles cross-platform)

## Technology Stack

| Layer | Technology |
|-------|------------|
| Desktop Framework | Tauri 2.0 |
| Frontend | React 19, TypeScript, Vite 6 |
| State (Frontend) | Zustand |
| Backend Runtime | Tokio |
| Terminal | Ghostty (external) |
| Styling | Tailwind CSS 4 |
| Layout | react-resizable-panels |

## Project Management

- Project tracked in vibe-kanban MCP (project: `agentic-ide`, id: `e8f629c4-c1bb-46ba-a60c-864690320d99`)
- Architecture plan: `lively-napping-hennessy.md` (in ~/.claude/plans/)
- Original implementation plan: `AGENT_ORCHESTRATOR_PHASE1_PLAN.md`
