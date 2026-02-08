# AgentForge

> High-performance desktop IDE for orchestrating multiple AI coding agents in parallel.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Status:** `v0.1.0-alpha` — Active development. Expect breaking changes.

---

## What is AgentForge?

AgentForge is a native desktop application that lets you run multiple [Claude Code](https://claude.ai/code) instances simultaneously, each in its own managed workspace. Built with Tauri 2.0 (Rust backend) and React (TypeScript frontend).

### Key Features

- **Multi-agent orchestration** — Spawn and manage multiple Claude Code instances in parallel
- **Structured chat UI** — Rich message rendering with markdown, syntax highlighting, and tool use cards
- **Permission management** — Approve or deny agent tool requests inline
- **Git integration** — Built-in status, diff, staging, and commit panel
- **Workspace isolation** — Git worktree-based workspace management
- **Dual output modes** — Structured JSON stream (primary) or terminal fallback (xterm.js)

## Prerequisites

- [Rust](https://rustup.rs/) (stable toolchain)
- [Node.js](https://nodejs.org/) v20+
- [Tauri 2.0 prerequisites](https://v2.tauri.app/start/prerequisites/)
- [Claude Code CLI](https://claude.ai/code) installed and authenticated

## Quickstart

```bash
# Clone the repository
git clone https://github.com/AgenticIDE/agentic-ide.git
cd agentic-ide

# Install frontend dependencies
npm install

# Run in development mode
cargo tauri dev
```

## Documentation

| Document | Description |
|----------|-------------|
| [CLAUDE.md](CLAUDE.md) | Architecture, patterns, and development guide |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [docs/claude-json-format.md](docs/claude-json-format.md) | Claude JSON streaming format reference |
| [docs/archive/](docs/archive/) | Archived design mockups and completed plans |

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  React Frontend (WebView)                           │
│  V3 Layout: LeftSidebar │ MainChat │ RightSidebar   │
│  Chat: Markdown + Syntax Highlighting + Tool Cards  │
├─────────────────────────────────────────────────────┤
│                     Tauri IPC                       │
├─────────────────────────────────────────────────────┤
│  Rust Backend (Tauri 2.0 + Tokio)                   │
│  AgentManager │ SessionStore │ WorkspaceManager     │
│  Process Pool: JSON stream + PTY fallback           │
└─────────────────────────────────────────────────────┘
```

## Project Tracking

- [GitHub Project Board](https://github.com/AgenticIDE/agentic-ide/projects) — Feature tracking and triage
- **Labels:** `bug`, `enhancement`, `documentation`, `good first issue`, `help wanted`

## License

[MIT](LICENSE)
