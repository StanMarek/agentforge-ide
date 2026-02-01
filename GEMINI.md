# GEMINI.md: Project AgentForge

This document provides a comprehensive overview of the "AgentForge" project, intended as an instructional context for AI-driven development.

## 1. Project Overview

**AgentForge** is a desktop IDE designed for orchestrating multiple AI coding agents in parallel. It aims to provide a unified, high-performance workspace for managing AI-assisted software development, drawing inspiration from tools like Cursor 2.0 but built on a more performant technology stack.

### Core Technologies

- **Desktop Framework**: **Tauri 2.0** (using Rust for the backend). This choice prioritizes performance, low memory usage, and small bundle sizes compared to Electron.
- **Frontend**: **React** with **TypeScript** and **Vite**. The UI will use **xterm.js** for terminal emulation.
- **Styling**: **Tailwind CSS**.
- **Backend**: **Rust** with the **Tokio** async runtime. It will manage agent subprocesses, PTYs (`portable-pty`), and state.
- **State Management**: **Zustand** for the frontend and a custom Rust state struct for the backend.
- **IPC**: Communication between the frontend and backend is handled via Tauri's built-in commands and events system.

### Architecture

The application follows a standard Tauri setup:

- A **Rust backend** (Tauri Core) is responsible for all heavy lifting, including:
    - **Agent Manager**: Spawning, managing, and terminating AI agent processes (e.g., `claude-cli`).
    - **Process Pool**: Handling PTY (pseudo-terminal) creation and I/O streams for each agent.
    - **Workspace Manager**: (Stretch Goal) Managing separate `git worktrees` for each agent to allow for isolated, parallel development on different branches.
    - **Session Store**: Persisting agent configurations and session data.
- A **React frontend** serves as the user interface, rendered in a WebView. It includes:
    - **Agent Panels**: Each hosting an `xterm.js` instance to display the output of a single AI agent.
    - **Orchestrator Panel**: A central dashboard to create, monitor, and manage the fleet of agents.
    - **Git Integration UI**: (As seen in mockups) A dedicated panel for source control, showing file status, diffs, commit history, and branch information.

The design mockups (`agentforge-mockup-v2.html`, `agentforge-states.html`, `agentforge-git-components.html`) provide a detailed visual reference for the UI and UX.

## 2. Building and Running

The project is not yet scaffolded. Based on the implementation plan, the following commands will be used.

**TODO**: Verify these commands after running `cargo tauri init`.

1.  **Install Dependencies**:
    ```bash
    # Install frontend dependencies
    npm install
    ```

2.  **Run in Development Mode**:
    This command will start the Vite dev server for the frontend and build/run the Rust backend simultaneously.
    ```bash
    # Run the Tauri application in development mode with live-reloading
    cargo tauri dev
    ```

3.  **Build for Production**:
    This command will bundle the application into a native executable for the target platform.
    ```bash
    # Build and bundle the application
    cargo tauri build
    ```

## 3. Development Conventions

### Directory Structure

The project plan specifies the following directory structure:

```
agentforge/
├── src-tauri/                    # Rust backend
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs               # Main entry point
│       ├── agents/               # Agent process management
│       ├── workspace/            # Git worktree management
│       ├── commands/             # Tauri command handlers
│       └── state.rs              # Backend application state
├── src/                          # React frontend
│   ├── App.tsx
│   ├── main.tsx
│   ├── components/               # React components (AgentTerminal, AgentPanel, etc.)
│   ├── stores/                   # Zustand state management stores
│   ├── hooks/                    # Custom React hooks
│   └── lib/                      # Library/utility functions
├── package.json
├── vite.config.ts
└── tailwind.config.js
```

### Coding Style & Tooling

- **Rust**: Code should be formatted with `rustfmt` and checked with `clippy`.
- **TypeScript/React**: Code should be formatted with `prettier` and linted with `eslint`.
- **UI/UX**: All UI development should adhere to the visual and component states defined in:
    - `agentforge-mockup-v2.html` (Primary UI Mockup)
    - `agentforge-states.html` (Component States)
    - `agentforge-git-components.html` (Git UI Components)
- **State Management**: Follow the patterns established in the plan. Use `Zustand` for frontend state and the `Arc<RwLock<AppState>>` pattern for shared state in the Rust backend.
- **API (IPC)**: New functionality requiring backend interaction should be exposed as a new Tauri `#[tauri::command]` in the Rust backend and called from the frontend using Tauri's `invoke` API. Asynchronous events from backend to frontend should use Tauri's event emitting system.
