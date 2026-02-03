# Agent Orchestrator IDE - Phase 1 Implementation Plan

## Project Vision

**AgentForge** (working name) - A high-performance IDE for orchestrating multiple AI coding agents in parallel, providing an integrated workspace similar to multiple terminals but purpose-built for AI agent management.

---

## Research Summary

### Market Gap Analysis

The research reveals a significant gap in the tooling landscape:

1. **No official multi-agent Claude Code IDE** - Anthropic hasn't released an official orchestration tool
2. **Fragmented community solutions** - Tools like `claude-flow`, `ccswarm`, and `Oh My Claude Code` exist but lack polish
3. **Cursor 2.0** is the only commercial IDE with native multi-agent support (8 agents via git worktrees)
4. **Key pain points** identified:
   - Context bloat management across agents
   - No unified dashboard for agent monitoring
   - Manual process management and output aggregation
   - Difficulty maintaining session state across restarts

### Technology Decision Matrix

| Component | Recommended | Rationale |
|-----------|-------------|-----------|
| **Desktop Framework** | Tauri 2.0 | 5-6x less memory than Electron, 90% smaller bundles, Rust backend |
| **Frontend** | React | Rich ecosystem, familiar to most developers |
| **Terminal** | Ghostty (external) | Native terminal performance, no rendering issues, user can interact naturally |
| **Async Runtime** | Tokio | Industry standard, work-stealing scheduler, massive ecosystem |
| **IPC** | Tauri commands + events | Built-in, type-safe, optimized for streaming |
| **Process Management** | tokio::process | Async subprocess spawning, signal handling |
| **State Management** | Zustand (frontend) + Rust State (backend) | Simple, performant, type-safe |

> **Note**: Original plan used xterm.js + portable-pty for embedded terminals. This was replaced with
> external Ghostty spawning for better performance and user experience. See Architecture Note below.

### Why Tauri over Alternatives

| Metric | Tauri | Electron | Bun-only |
|--------|-------|----------|----------|
| Memory (idle) | 30-50 MB | 150-300 MB | N/A (CLI) |
| Bundle Size | 2.5-10 MB | 85+ MB | 20-50 MB |
| Startup | <500ms | 1-2s | 6ms |
| GPU Rendering | Native | Chromium | No GUI |
| Process Management | Excellent | Good | Excellent |

**Decision**: Tauri provides the best balance of performance, bundle size, and developer experience for a desktop IDE.

---

## Phase 1: Foundation (MVP)

### Goals
1. Create a working prototype with core agent management
2. Support 2-8 Claude Code instances running in parallel
3. Provide unified output viewing and input routing
4. Enable session persistence and resumption

### Duration: 8-10 weeks

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      AgentForge Desktop App                      │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────┐│
│  │                    React Frontend (WebView)                  ││
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────────┐││
│  │  │ Agent 1  │ │ Agent 2  │ │ Agent 3  │ │  Orchestrator   │││
│  │  │ Terminal │ │ Terminal │ │ Terminal │ │     Panel       │││
│  │  │ (xterm)  │ │ (xterm)  │ │ (xterm)  │ │                 │││
│  │  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────────┬────────┘││
│  │       │            │            │                │          ││
│  │       └────────────┴────────────┴────────────────┘          ││
│  │                           │                                  ││
│  │                     Tauri IPC Bridge                         ││
│  └───────────────────────────┬─────────────────────────────────┘│
├──────────────────────────────┼──────────────────────────────────┤
│  ┌───────────────────────────┴─────────────────────────────────┐│
│  │                    Rust Backend (Tauri Core)                 ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐││
│  │  │ Agent       │ │ Session     │ │ Workspace               │││
│  │  │ Manager     │ │ Store       │ │ Manager                 │││
│  │  │             │ │             │ │ (Git Worktrees)         │││
│  │  └──────┬──────┘ └──────┬──────┘ └───────────┬─────────────┘││
│  │         │               │                     │              ││
│  │  ┌──────┴───────────────┴─────────────────────┴─────────────┐││
│  │  │              Process Pool (tokio::process)                │││
│  │  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │││
│  │  │  │ Claude 1 │ │ Claude 2 │ │ Claude 3 │ │ Claude N │    │││
│  │  │  │  (PTY)   │ │  (PTY)   │ │  (PTY)   │ │  (PTY)   │    │││
│  │  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘    │││
│  │  └──────────────────────────────────────────────────────────┘││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

---

## Detailed Component Specifications

### 1. Project Setup & Scaffolding

#### Directory Structure
```
agentforge/
├── src-tauri/                    # Rust backend
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── capabilities/
│   │   └── default.json          # Permission scopes
│   └── src/
│       ├── main.rs               # Entry point
│       ├── lib.rs                # Library exports
│       ├── agents/               # Agent management
│       │   ├── mod.rs
│       │   ├── manager.rs        # Agent lifecycle
│       │   ├── process.rs        # PTY/process handling
│       │   └── session.rs        # Session persistence
│       ├── workspace/            # Git worktree management
│       │   ├── mod.rs
│       │   └── worktree.rs
│       ├── commands/             # Tauri commands
│       │   ├── mod.rs
│       │   ├── agent_commands.rs
│       │   └── workspace_commands.rs
│       └── state.rs              # Application state
├── src/                          # React frontend
│   ├── App.tsx
│   ├── main.tsx
│   ├── components/
│   │   ├── AgentTerminal.tsx     # xterm.js wrapper
│   │   ├── AgentPanel.tsx        # Single agent view
│   │   ├── OrchestratorPanel.tsx # Control panel
│   │   ├── SessionList.tsx       # Saved sessions
│   │   └── Layout.tsx            # Split pane layout
│   ├── stores/
│   │   ├── agentStore.ts         # Zustand store
│   │   └── sessionStore.ts
│   ├── hooks/
│   │   ├── useAgent.ts
│   │   └── useTauriEvents.ts
│   └── lib/
│       ├── tauri.ts              # Tauri invoke wrappers
│       └── types.ts              # TypeScript interfaces
├── package.json
├── vite.config.ts
└── tailwind.config.js
```

#### Initial Dependencies

**Rust (Cargo.toml)**
```toml
[package]
name = "agentforge"
version = "0.1.0"
edition = "2024"

[dependencies]
tauri = { version = "2", features = ["shell-open", "shell-execute", "shell-spawn"] }
tauri-plugin-shell = "2"
tauri-plugin-store = "2"
tauri-plugin-fs = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
tokio = { version = "1", features = ["full"] }
portable-pty = "0.9"
uuid = { version = "1", features = ["v4"] }
chrono = "0.4"
thiserror = "2"
tracing = "0.1"
tracing-subscriber = "0.3"

[build-dependencies]
tauri-build = "2"
```

**JavaScript (package.json)**
```json
{
  "dependencies": {
    "@tauri-apps/api": "^2.0.0",
    "@tauri-apps/plugin-shell": "^2.0.0",
    "@tauri-apps/plugin-store": "^2.0.0",
    "@tauri-apps/plugin-fs": "^2.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@xterm/xterm": "^5.5.0",
    "@xterm/addon-fit": "^0.10.0",
    "@xterm/addon-webgl": "^0.18.0",
    "zustand": "^5.0.0",
    "react-resizable-panels": "^2.0.0",
    "lucide-react": "^0.400.0"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "typescript": "^5.5.0",
    "vite": "^6.0.0",
    "@vitejs/plugin-react": "^4.0.0",
    "tailwindcss": "^4.0.0",
    "autoprefixer": "^10.4.0"
  }
}
```

---

### 2. Rust Backend Implementation

#### 2.1 Application State

```rust
// src-tauri/src/state.rs

use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use uuid::Uuid;

#[derive(Default)]
pub struct AppState {
    pub agents: Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
    pub sessions: Arc<RwLock<HashMap<Uuid, SessionData>>>,
    pub active_workspace: Arc<RwLock<Option<WorkspaceInfo>>>,
}

pub struct AgentHandle {
    pub id: Uuid,
    pub name: String,
    pub status: AgentStatus,
    pub process: Option<tokio::process::Child>,
    pub pty_pair: Option<portable_pty::PtyPair>,
    pub session_id: Option<String>,  // Claude Code session ID
    pub worktree_path: Option<std::path::PathBuf>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub config: AgentConfig,
}

#[derive(Clone, serde::Serialize)]
pub enum AgentStatus {
    Idle,
    Starting,
    Running,
    Busy,       // Processing a request
    Stopped,
    Error(String),
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct AgentConfig {
    pub model: String,               // "sonnet", "opus", "haiku"
    pub max_turns: Option<u32>,
    pub allowed_tools: Vec<String>,
    pub system_prompt: Option<String>,
    pub working_directory: std::path::PathBuf,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct SessionData {
    pub id: Uuid,
    pub name: String,
    pub agents: Vec<AgentSnapshot>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct AgentSnapshot {
    pub agent_id: Uuid,
    pub name: String,
    pub claude_session_id: Option<String>,
    pub config: AgentConfig,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct WorkspaceInfo {
    pub root_path: std::path::PathBuf,
    pub worktrees: Vec<WorktreeInfo>,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct WorktreeInfo {
    pub name: String,
    pub path: std::path::PathBuf,
    pub branch: String,
    pub agent_id: Option<Uuid>,
}
```

#### 2.2 Agent Manager

```rust
// src-tauri/src/agents/manager.rs

use crate::state::{AgentHandle, AgentConfig, AgentStatus, AppState};
use portable_pty::{native_pty_system, PtySize, CommandBuilder};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use uuid::Uuid;

pub struct AgentManager {
    state: Arc<AppState>,
    app_handle: AppHandle,
}

impl AgentManager {
    pub fn new(state: Arc<AppState>, app_handle: AppHandle) -> Self {
        Self { state, app_handle }
    }

    /// Spawn a new Claude Code agent
    pub async fn spawn_agent(
        &self,
        name: String,
        config: AgentConfig,
    ) -> Result<Uuid, AgentError> {
        let agent_id = Uuid::new_v4();

        // Create PTY
        let pty_system = native_pty_system();
        let pty_pair = pty_system.openpty(PtySize {
            rows: 24,
            cols: 80,
            pixel_width: 0,
            pixel_height: 0,
        })?;

        // Build Claude Code command
        let mut cmd = CommandBuilder::new("claude");
        cmd.arg("--output-format").arg("stream-json");
        cmd.arg("--verbose");

        if let Some(max_turns) = config.max_turns {
            cmd.arg("--max-turns").arg(max_turns.to_string());
        }

        for tool in &config.allowed_tools {
            cmd.arg("--allowedTools").arg(tool);
        }

        cmd.cwd(&config.working_directory);

        // Spawn child process in PTY
        let child = pty_pair.slave.spawn_command(cmd)?;

        // Create agent handle
        let agent = AgentHandle {
            id: agent_id,
            name: name.clone(),
            status: AgentStatus::Running,
            process: Some(child),
            pty_pair: Some(pty_pair),
            session_id: None,
            worktree_path: Some(config.working_directory.clone()),
            created_at: chrono::Utc::now(),
            config,
        };

        // Store agent
        {
            let mut agents = self.state.agents.write().await;
            agents.insert(agent_id, agent);
        }

        // Start output reader task
        self.start_output_reader(agent_id).await;

        // Emit event to frontend
        self.app_handle.emit("agent:spawned", AgentSpawnedEvent {
            agent_id,
            name,
        })?;

        Ok(agent_id)
    }

    /// Start async task to read PTY output and emit to frontend
    async fn start_output_reader(&self, agent_id: Uuid) {
        let state = self.state.clone();
        let app_handle = self.app_handle.clone();

        tokio::spawn(async move {
            let reader = {
                let agents = state.agents.read().await;
                if let Some(agent) = agents.get(&agent_id) {
                    if let Some(ref pty_pair) = agent.pty_pair {
                        Some(pty_pair.master.try_clone_reader().unwrap())
                    } else {
                        None
                    }
                } else {
                    None
                }
            };

            if let Some(reader) = reader {
                let mut buf_reader = BufReader::new(reader);
                let mut line = String::new();

                loop {
                    line.clear();
                    match buf_reader.read_line(&mut line).await {
                        Ok(0) => break, // EOF
                        Ok(_) => {
                            // Emit output to frontend
                            let _ = app_handle.emit("agent:output", AgentOutputEvent {
                                agent_id,
                                data: line.clone(),
                            });
                        }
                        Err(e) => {
                            eprintln!("Error reading PTY output: {}", e);
                            break;
                        }
                    }
                }
            }

            // Mark agent as stopped
            let mut agents = state.agents.write().await;
            if let Some(agent) = agents.get_mut(&agent_id) {
                agent.status = AgentStatus::Stopped;
            }

            let _ = app_handle.emit("agent:stopped", AgentStoppedEvent { agent_id });
        });
    }

    /// Send input to an agent
    pub async fn send_input(
        &self,
        agent_id: Uuid,
        input: String,
    ) -> Result<(), AgentError> {
        let agents = self.state.agents.read().await;

        if let Some(agent) = agents.get(&agent_id) {
            if let Some(ref pty_pair) = agent.pty_pair {
                let mut writer = pty_pair.master.take_writer()?;
                writer.write_all(input.as_bytes())?;
                writer.flush()?;
                Ok(())
            } else {
                Err(AgentError::NoPty)
            }
        } else {
            Err(AgentError::NotFound(agent_id))
        }
    }

    /// Stop an agent gracefully
    pub async fn stop_agent(&self, agent_id: Uuid) -> Result<(), AgentError> {
        let mut agents = self.state.agents.write().await;

        if let Some(agent) = agents.get_mut(&agent_id) {
            // Send SIGTERM to process
            if let Some(ref mut process) = agent.process {
                process.start_kill()?;
            }
            agent.status = AgentStatus::Stopped;

            self.app_handle.emit("agent:stopped", AgentStoppedEvent { agent_id })?;
            Ok(())
        } else {
            Err(AgentError::NotFound(agent_id))
        }
    }

    /// Kill all agents
    pub async fn stop_all_agents(&self) -> Result<(), AgentError> {
        let agent_ids: Vec<Uuid> = {
            let agents = self.state.agents.read().await;
            agents.keys().cloned().collect()
        };

        for id in agent_ids {
            let _ = self.stop_agent(id).await;
        }

        Ok(())
    }

    /// Resize agent terminal
    pub async fn resize_agent(
        &self,
        agent_id: Uuid,
        rows: u16,
        cols: u16,
    ) -> Result<(), AgentError> {
        let agents = self.state.agents.read().await;

        if let Some(agent) = agents.get(&agent_id) {
            if let Some(ref pty_pair) = agent.pty_pair {
                pty_pair.master.resize(PtySize {
                    rows,
                    cols,
                    pixel_width: 0,
                    pixel_height: 0,
                })?;
                Ok(())
            } else {
                Err(AgentError::NoPty)
            }
        } else {
            Err(AgentError::NotFound(agent_id))
        }
    }
}

// Event types
#[derive(Clone, serde::Serialize)]
pub struct AgentSpawnedEvent {
    pub agent_id: Uuid,
    pub name: String,
}

#[derive(Clone, serde::Serialize)]
pub struct AgentOutputEvent {
    pub agent_id: Uuid,
    pub data: String,
}

#[derive(Clone, serde::Serialize)]
pub struct AgentStoppedEvent {
    pub agent_id: Uuid,
}

// Error types
#[derive(Debug, thiserror::Error)]
pub enum AgentError {
    #[error("Agent not found: {0}")]
    NotFound(Uuid),
    #[error("No PTY available")]
    NoPty,
    #[error("PTY error: {0}")]
    PtyError(#[from] portable_pty::Error),
    #[error("IO error: {0}")]
    IoError(#[from] std::io::Error),
    #[error("Tauri error: {0}")]
    TauriError(#[from] tauri::Error),
}
```

#### 2.3 Tauri Commands

```rust
// src-tauri/src/commands/agent_commands.rs

use crate::agents::manager::AgentManager;
use crate::state::{AgentConfig, AppState};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

#[tauri::command]
pub async fn spawn_agent(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    name: String,
    config: AgentConfig,
) -> Result<String, String> {
    let manager = AgentManager::new(state.inner().clone(), app_handle);

    manager
        .spawn_agent(name, config)
        .await
        .map(|id| id.to_string())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn send_agent_input(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    agent_id: String,
    input: String,
) -> Result<(), String> {
    let id = Uuid::parse_str(&agent_id).map_err(|e| e.to_string())?;
    let manager = AgentManager::new(state.inner().clone(), app_handle);

    manager
        .send_input(id, input)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn stop_agent(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    agent_id: String,
) -> Result<(), String> {
    let id = Uuid::parse_str(&agent_id).map_err(|e| e.to_string())?;
    let manager = AgentManager::new(state.inner().clone(), app_handle);

    manager
        .stop_agent(id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn resize_agent_terminal(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    agent_id: String,
    rows: u16,
    cols: u16,
) -> Result<(), String> {
    let id = Uuid::parse_str(&agent_id).map_err(|e| e.to_string())?;
    let manager = AgentManager::new(state.inner().clone(), app_handle);

    manager
        .resize_agent(id, rows, cols)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_agents(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentInfo>, String> {
    let agents = state.agents.read().await;

    Ok(agents
        .values()
        .map(|a| AgentInfo {
            id: a.id.to_string(),
            name: a.name.clone(),
            status: format!("{:?}", a.status),
            created_at: a.created_at.to_rfc3339(),
        })
        .collect())
}

#[derive(serde::Serialize)]
pub struct AgentInfo {
    pub id: String,
    pub name: String,
    pub status: String,
    pub created_at: String,
}
```

#### 2.4 Main Entry Point

```rust
// src-tauri/src/main.rs

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod agents;
mod commands;
mod state;
mod workspace;

use state::AppState;
use std::sync::Arc;

fn main() {
    // Initialize logging
    tracing_subscriber::fmt::init();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .manage(Arc::new(AppState::default()))
        .invoke_handler(tauri::generate_handler![
            commands::agent_commands::spawn_agent,
            commands::agent_commands::send_agent_input,
            commands::agent_commands::stop_agent,
            commands::agent_commands::resize_agent_terminal,
            commands::agent_commands::list_agents,
            commands::workspace_commands::init_workspace,
            commands::workspace_commands::create_worktree,
            commands::workspace_commands::list_worktrees,
        ])
        .setup(|app| {
            // Graceful shutdown handler
            let state = app.state::<Arc<AppState>>();
            let state_clone = state.inner().clone();

            app.listen("tauri://close-requested", move |_| {
                let state = state_clone.clone();
                tauri::async_runtime::block_on(async {
                    // Stop all agents on exit
                    let agents = state.agents.read().await;
                    for agent in agents.values() {
                        if let Some(ref process) = agent.process {
                            let _ = process.kill();
                        }
                    }
                });
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error running tauri application");
}
```

---

### 3. React Frontend Implementation

#### 3.1 Agent Store (Zustand)

```typescript
// src/stores/agentStore.ts

import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

interface Agent {
  id: string;
  name: string;
  status: 'idle' | 'starting' | 'running' | 'busy' | 'stopped' | 'error';
  output: string[];
  createdAt: string;
}

interface AgentConfig {
  model: string;
  max_turns?: number;
  allowed_tools: string[];
  system_prompt?: string;
  working_directory: string;
}

interface AgentStore {
  agents: Map<string, Agent>;
  activeAgentId: string | null;

  // Actions
  spawnAgent: (name: string, config: AgentConfig) => Promise<string>;
  stopAgent: (agentId: string) => Promise<void>;
  sendInput: (agentId: string, input: string) => Promise<void>;
  resizeTerminal: (agentId: string, rows: number, cols: number) => Promise<void>;
  setActiveAgent: (agentId: string | null) => void;
  appendOutput: (agentId: string, data: string) => void;
  updateStatus: (agentId: string, status: Agent['status']) => void;

  // Initialization
  setupEventListeners: () => Promise<void>;
}

export const useAgentStore = create<AgentStore>((set, get) => ({
  agents: new Map(),
  activeAgentId: null,

  spawnAgent: async (name, config) => {
    const agentId = await invoke<string>('spawn_agent', { name, config });

    set((state) => {
      const newAgents = new Map(state.agents);
      newAgents.set(agentId, {
        id: agentId,
        name,
        status: 'starting',
        output: [],
        createdAt: new Date().toISOString(),
      });
      return { agents: newAgents, activeAgentId: agentId };
    });

    return agentId;
  },

  stopAgent: async (agentId) => {
    await invoke('stop_agent', { agentId });
  },

  sendInput: async (agentId, input) => {
    await invoke('send_agent_input', { agentId, input });
  },

  resizeTerminal: async (agentId, rows, cols) => {
    await invoke('resize_agent_terminal', { agentId, rows, cols });
  },

  setActiveAgent: (agentId) => {
    set({ activeAgentId: agentId });
  },

  appendOutput: (agentId, data) => {
    set((state) => {
      const newAgents = new Map(state.agents);
      const agent = newAgents.get(agentId);
      if (agent) {
        agent.output = [...agent.output, data];
        agent.status = 'running';
        newAgents.set(agentId, agent);
      }
      return { agents: newAgents };
    });
  },

  updateStatus: (agentId, status) => {
    set((state) => {
      const newAgents = new Map(state.agents);
      const agent = newAgents.get(agentId);
      if (agent) {
        agent.status = status;
        newAgents.set(agentId, agent);
      }
      return { agents: newAgents };
    });
  },

  setupEventListeners: async () => {
    // Listen for agent output
    await listen<{ agent_id: string; data: string }>('agent:output', (event) => {
      get().appendOutput(event.payload.agent_id, event.payload.data);
    });

    // Listen for agent spawned
    await listen<{ agent_id: string; name: string }>('agent:spawned', (event) => {
      get().updateStatus(event.payload.agent_id, 'running');
    });

    // Listen for agent stopped
    await listen<{ agent_id: string }>('agent:stopped', (event) => {
      get().updateStatus(event.payload.agent_id, 'stopped');
    });
  },
}));
```

#### 3.2 Agent Terminal Component

```tsx
// src/components/AgentTerminal.tsx

import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import { useAgentStore } from '../stores/agentStore';
import '@xterm/xterm/css/xterm.css';

interface AgentTerminalProps {
  agentId: string;
}

export function AgentTerminal({ agentId }: AgentTerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  const { sendInput, resizeTerminal, agents } = useAgentStore();
  const agent = agents.get(agentId);

  useEffect(() => {
    if (!terminalRef.current) return;

    // Initialize xterm.js
    const terminal = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'JetBrains Mono, Menlo, Monaco, monospace',
      theme: {
        background: '#1a1b26',
        foreground: '#a9b1d6',
        cursor: '#c0caf5',
        cursorAccent: '#1a1b26',
        selectionBackground: '#33467c',
        black: '#15161e',
        red: '#f7768e',
        green: '#9ece6a',
        yellow: '#e0af68',
        blue: '#7aa2f7',
        magenta: '#bb9af7',
        cyan: '#7dcfff',
        white: '#a9b1d6',
      },
    });

    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);

    // Try WebGL addon for better performance
    try {
      const webglAddon = new WebglAddon();
      terminal.loadAddon(webglAddon);
    } catch (e) {
      console.warn('WebGL addon not supported, falling back to canvas');
    }

    terminal.open(terminalRef.current);
    fitAddon.fit();

    xtermRef.current = terminal;
    fitAddonRef.current = fitAddon;

    // Handle user input
    terminal.onData((data) => {
      sendInput(agentId, data);
    });

    // Handle resize
    const handleResize = () => {
      fitAddon.fit();
      const { rows, cols } = terminal;
      resizeTerminal(agentId, rows, cols);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(terminalRef.current);

    return () => {
      resizeObserver.disconnect();
      terminal.dispose();
    };
  }, [agentId, sendInput, resizeTerminal]);

  // Write agent output to terminal
  useEffect(() => {
    if (!xtermRef.current || !agent) return;

    const lastOutput = agent.output[agent.output.length - 1];
    if (lastOutput) {
      xtermRef.current.write(lastOutput);
    }
  }, [agent?.output]);

  return (
    <div
      ref={terminalRef}
      className="w-full h-full bg-[#1a1b26]"
    />
  );
}
```

#### 3.3 Agent Panel Component

```tsx
// src/components/AgentPanel.tsx

import { AgentTerminal } from './AgentTerminal';
import { useAgentStore } from '../stores/agentStore';
import { Square, Play, Pause, X, Activity } from 'lucide-react';

interface AgentPanelProps {
  agentId: string;
  onClose: () => void;
}

export function AgentPanel({ agentId, onClose }: AgentPanelProps) {
  const { agents, stopAgent, setActiveAgent, activeAgentId } = useAgentStore();
  const agent = agents.get(agentId);

  if (!agent) return null;

  const isActive = activeAgentId === agentId;
  const statusColor = {
    idle: 'bg-gray-500',
    starting: 'bg-yellow-500 animate-pulse',
    running: 'bg-green-500',
    busy: 'bg-blue-500 animate-pulse',
    stopped: 'bg-gray-600',
    error: 'bg-red-500',
  }[agent.status];

  return (
    <div
      className={`flex flex-col h-full border rounded-lg overflow-hidden ${
        isActive ? 'border-blue-500' : 'border-gray-700'
      }`}
      onClick={() => setActiveAgent(agentId)}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${statusColor}`} />
          <span className="text-sm font-medium text-gray-200">
            {agent.name}
          </span>
          <span className="text-xs text-gray-500">
            {agent.status}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              stopAgent(agentId);
            }}
            className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-red-400"
            title="Stop agent"
          >
            <Square size={14} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-white"
            title="Close panel"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Terminal */}
      <div className="flex-1">
        <AgentTerminal agentId={agentId} />
      </div>
    </div>
  );
}
```

#### 3.4 Orchestrator Panel

```tsx
// src/components/OrchestratorPanel.tsx

import { useState } from 'react';
import { useAgentStore } from '../stores/agentStore';
import { Plus, Play, Square, Trash2, Settings } from 'lucide-react';

interface NewAgentForm {
  name: string;
  model: 'sonnet' | 'opus' | 'haiku';
  workingDirectory: string;
}

export function OrchestratorPanel() {
  const { agents, spawnAgent, stopAgent } = useAgentStore();
  const [showNewAgentForm, setShowNewAgentForm] = useState(false);
  const [formData, setFormData] = useState<NewAgentForm>({
    name: '',
    model: 'sonnet',
    workingDirectory: '',
  });

  const handleSpawnAgent = async () => {
    if (!formData.name || !formData.workingDirectory) return;

    await spawnAgent(formData.name, {
      model: formData.model,
      allowed_tools: ['Read', 'Write', 'Edit', 'Bash', 'Glob', 'Grep'],
      working_directory: formData.workingDirectory,
    });

    setFormData({ name: '', model: 'sonnet', workingDirectory: '' });
    setShowNewAgentForm(false);
  };

  const agentList = Array.from(agents.values());
  const runningCount = agentList.filter(a => a.status === 'running').length;

  return (
    <div className="flex flex-col h-full bg-gray-900 border-r border-gray-700">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-700">
        <h2 className="text-lg font-semibold text-white">Agent Orchestrator</h2>
        <p className="text-sm text-gray-400">
          {runningCount} of {agentList.length} agents running
        </p>
      </div>

      {/* Quick Actions */}
      <div className="p-4 border-b border-gray-700">
        <button
          onClick={() => setShowNewAgentForm(true)}
          className="flex items-center gap-2 w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-medium transition-colors"
        >
          <Plus size={18} />
          New Agent
        </button>
      </div>

      {/* New Agent Form */}
      {showNewAgentForm && (
        <div className="p-4 border-b border-gray-700 space-y-3">
          <input
            type="text"
            placeholder="Agent name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />

          <select
            value={formData.model}
            onChange={(e) => setFormData({ ...formData, model: e.target.value as any })}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white focus:outline-none focus:border-blue-500"
          >
            <option value="sonnet">Claude Sonnet</option>
            <option value="opus">Claude Opus</option>
            <option value="haiku">Claude Haiku</option>
          </select>

          <input
            type="text"
            placeholder="Working directory path"
            value={formData.workingDirectory}
            onChange={(e) => setFormData({ ...formData, workingDirectory: e.target.value })}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />

          <div className="flex gap-2">
            <button
              onClick={handleSpawnAgent}
              className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 rounded text-white font-medium"
            >
              Spawn
            </button>
            <button
              onClick={() => setShowNewAgentForm(false)}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Agent List */}
      <div className="flex-1 overflow-y-auto">
        {agentList.map((agent) => (
          <div
            key={agent.id}
            className="flex items-center justify-between px-4 py-3 border-b border-gray-800 hover:bg-gray-800"
          >
            <div className="flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full ${
                agent.status === 'running' ? 'bg-green-500' :
                agent.status === 'stopped' ? 'bg-gray-500' :
                agent.status === 'error' ? 'bg-red-500' :
                'bg-yellow-500 animate-pulse'
              }`} />
              <div>
                <p className="text-sm font-medium text-white">{agent.name}</p>
                <p className="text-xs text-gray-500">{agent.status}</p>
              </div>
            </div>

            <div className="flex gap-1">
              {agent.status === 'running' && (
                <button
                  onClick={() => stopAgent(agent.id)}
                  className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-red-400"
                >
                  <Square size={14} />
                </button>
              )}
            </div>
          </div>
        ))}

        {agentList.length === 0 && (
          <div className="p-8 text-center text-gray-500">
            <p>No agents running</p>
            <p className="text-sm mt-1">Click "New Agent" to get started</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

#### 3.5 Main App Layout

```tsx
// src/App.tsx

import { useEffect, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { OrchestratorPanel } from './components/OrchestratorPanel';
import { AgentPanel } from './components/AgentPanel';
import { useAgentStore } from './stores/agentStore';

export default function App() {
  const { agents, setupEventListeners } = useAgentStore();
  const [visibleAgents, setVisibleAgents] = useState<string[]>([]);

  useEffect(() => {
    setupEventListeners();
  }, []);

  // Auto-add new agents to visible list
  useEffect(() => {
    const agentIds = Array.from(agents.keys());
    const newAgents = agentIds.filter(id => !visibleAgents.includes(id));
    if (newAgents.length > 0) {
      setVisibleAgents([...visibleAgents, ...newAgents]);
    }
  }, [agents]);

  const removeAgent = (agentId: string) => {
    setVisibleAgents(visibleAgents.filter(id => id !== agentId));
  };

  return (
    <div className="h-screen bg-gray-950 text-white">
      <PanelGroup direction="horizontal">
        {/* Orchestrator Sidebar */}
        <Panel defaultSize={20} minSize={15} maxSize={30}>
          <OrchestratorPanel />
        </Panel>

        <PanelResizeHandle className="w-1 bg-gray-700 hover:bg-blue-500 transition-colors" />

        {/* Agent Terminals Grid */}
        <Panel defaultSize={80}>
          <div className="h-full p-2">
            {visibleAgents.length === 0 ? (
              <div className="flex items-center justify-center h-full text-gray-500">
                <p>No agents visible. Spawn an agent to get started.</p>
              </div>
            ) : (
              <PanelGroup direction="horizontal">
                {visibleAgents.map((agentId, index) => (
                  <Fragment key={agentId}>
                    {index > 0 && (
                      <PanelResizeHandle className="w-1 bg-gray-700 hover:bg-blue-500 transition-colors" />
                    )}
                    <Panel minSize={20}>
                      <AgentPanel
                        agentId={agentId}
                        onClose={() => removeAgent(agentId)}
                      />
                    </Panel>
                  </Fragment>
                ))}
              </PanelGroup>
            )}
          </div>
        </Panel>
      </PanelGroup>
    </div>
  );
}
```

---

### 4. Git Worktree Integration (Phase 1 Stretch Goal)

```rust
// src-tauri/src/workspace/worktree.rs

use std::path::{Path, PathBuf};
use std::process::Command;
use uuid::Uuid;

pub struct WorktreeManager {
    repo_root: PathBuf,
}

impl WorktreeManager {
    pub fn new(repo_root: PathBuf) -> Self {
        Self { repo_root }
    }

    /// Create a new worktree for an agent
    pub fn create_worktree(
        &self,
        agent_id: Uuid,
        branch_name: Option<String>,
    ) -> Result<PathBuf, WorktreeError> {
        let worktree_name = format!("agent-{}", agent_id.to_string()[..8].to_string());
        let worktree_path = self.repo_root.join(".worktrees").join(&worktree_name);

        // Create worktrees directory if needed
        std::fs::create_dir_all(worktree_path.parent().unwrap())?;

        let branch = branch_name.unwrap_or_else(|| worktree_name.clone());

        // Create new branch and worktree
        let output = Command::new("git")
            .current_dir(&self.repo_root)
            .args(["worktree", "add", "-b", &branch, worktree_path.to_str().unwrap()])
            .output()?;

        if !output.status.success() {
            return Err(WorktreeError::GitError(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }

        Ok(worktree_path)
    }

    /// Remove a worktree
    pub fn remove_worktree(&self, worktree_path: &Path) -> Result<(), WorktreeError> {
        let output = Command::new("git")
            .current_dir(&self.repo_root)
            .args(["worktree", "remove", "--force", worktree_path.to_str().unwrap()])
            .output()?;

        if !output.status.success() {
            return Err(WorktreeError::GitError(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }

        Ok(())
    }

    /// List all worktrees
    pub fn list_worktrees(&self) -> Result<Vec<WorktreeInfo>, WorktreeError> {
        let output = Command::new("git")
            .current_dir(&self.repo_root)
            .args(["worktree", "list", "--porcelain"])
            .output()?;

        if !output.status.success() {
            return Err(WorktreeError::GitError(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }

        // Parse porcelain output
        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut worktrees = Vec::new();
        let mut current: Option<WorktreeInfo> = None;

        for line in stdout.lines() {
            if line.starts_with("worktree ") {
                if let Some(wt) = current.take() {
                    worktrees.push(wt);
                }
                current = Some(WorktreeInfo {
                    path: PathBuf::from(&line[9..]),
                    branch: String::new(),
                    head: String::new(),
                });
            } else if line.starts_with("branch ") {
                if let Some(ref mut wt) = current {
                    wt.branch = line[7..].to_string();
                }
            } else if line.starts_with("HEAD ") {
                if let Some(ref mut wt) = current {
                    wt.head = line[5..].to_string();
                }
            }
        }

        if let Some(wt) = current {
            worktrees.push(wt);
        }

        Ok(worktrees)
    }
}

#[derive(Clone, serde::Serialize)]
pub struct WorktreeInfo {
    pub path: PathBuf,
    pub branch: String,
    pub head: String,
}

#[derive(Debug, thiserror::Error)]
pub enum WorktreeError {
    #[error("Git error: {0}")]
    GitError(String),
    #[error("IO error: {0}")]
    IoError(#[from] std::io::Error),
}
```

---

## Development Milestones

### Week 1-2: Project Setup & Core Infrastructure
- [x] Initialize Tauri 2.0 project with React + TypeScript
- [x] Set up Rust project structure and dependencies
- [x] Implement basic AppState and agent data structures
- [x] Create Tauri commands skeleton
- [x] Set up development tooling (ESLint, Prettier, Clippy)

### Week 3-4: Agent Process Management
- [x] Implement PTY spawning with portable-pty
- [x] Create async output reader with tokio
- [x] Implement agent lifecycle (spawn, stop, restart)
- [x] Set up Tauri event system for real-time output streaming
- [x] Handle process cleanup on app exit

### Week 5-6: Frontend Terminal Integration
- [x] Integrate xterm.js with WebGL addon
- [x] Implement bidirectional communication (input/output)
- [x] Create resizable panel layout
- [x] Build agent list/status sidebar
- [x] Implement terminal resizing

### Week 7-8: Architecture Pivot (Worktree-Centric Design)
- [x] Remove xterm.js and embedded terminals
- [x] Implement Ghostty spawning for agents
- [x] Create Project and ManagedWorktree data models
- [x] Build worktree-centric sidebar UI
- [x] Add requirements checking (Ghostty, Claude CLI)

### Week 9-10: Code Review & Git Integration
- [x] Implement Git status monitoring (modified, staged, untracked files)
- [x] Create DiffViewer with file tree and change indicators
- [x] Add branch display per worktree
- [x] Implement polling-based git status updates
- [x] Add diff viewer with syntax highlighting
- [x] Quick actions (stage, unstage, commit)
- [x] Worktree merge functionality

### Completed Stretch Goals
- [x] Basic Claude Code session resumption (`--resume` flag support)
- [x] Worktree merge back to base branch

---

## 5. Git Integration (Phase 1 Final Step)

### 5.1 Git Manager (Rust Backend)

```rust
// src-tauri/src/git/manager.rs

use std::path::{Path, PathBuf};
use std::process::Command;
use serde::{Deserialize, Serialize};
use notify::{Watcher, RecursiveMode, Event};
use tokio::sync::mpsc;
use tauri::{AppHandle, Emitter};

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct GitStatus {
    pub branch: String,
    pub ahead: u32,
    pub behind: u32,
    pub staged: Vec<FileChange>,
    pub modified: Vec<FileChange>,
    pub untracked: Vec<FileChange>,
    pub conflicts: Vec<FileChange>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct FileChange {
    pub path: String,
    pub status: FileStatus,
    pub old_path: Option<String>,  // For renames
    pub insertions: Option<u32>,
    pub deletions: Option<u32>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub enum FileStatus {
    Added,
    Modified,
    Deleted,
    Renamed,
    Copied,
    Untracked,
    Conflicted,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct CommitInfo {
    pub hash: String,
    pub short_hash: String,
    pub author: String,
    pub email: String,
    pub date: String,
    pub message: String,
    pub files_changed: u32,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct BranchInfo {
    pub name: String,
    pub is_current: bool,
    pub is_remote: bool,
    pub upstream: Option<String>,
    pub last_commit: String,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct FileDiff {
    pub path: String,
    pub hunks: Vec<DiffHunk>,
    pub is_binary: bool,
    pub old_mode: Option<String>,
    pub new_mode: Option<String>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct DiffHunk {
    pub old_start: u32,
    pub old_lines: u32,
    pub new_start: u32,
    pub new_lines: u32,
    pub lines: Vec<DiffLine>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct DiffLine {
    pub line_type: DiffLineType,
    pub content: String,
    pub old_line_num: Option<u32>,
    pub new_line_num: Option<u32>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub enum DiffLineType {
    Context,
    Addition,
    Deletion,
    Header,
}

pub struct GitManager {
    repo_path: PathBuf,
    app_handle: AppHandle,
}

impl GitManager {
    pub fn new(repo_path: PathBuf, app_handle: AppHandle) -> Self {
        Self { repo_path, app_handle }
    }

    /// Get comprehensive git status
    pub fn get_status(&self) -> Result<GitStatus, GitError> {
        // Get branch info
        let branch = self.get_current_branch()?;
        let (ahead, behind) = self.get_ahead_behind()?;

        // Get file status using porcelain v2
        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(["status", "--porcelain=v2", "--branch", "-uall"])
            .output()?;

        if !output.status.success() {
            return Err(GitError::CommandFailed(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }

        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut staged = Vec::new();
        let mut modified = Vec::new();
        let mut untracked = Vec::new();
        let mut conflicts = Vec::new();

        for line in stdout.lines() {
            if line.starts_with("1 ") || line.starts_with("2 ") {
                // Changed entry
                let parts: Vec<&str> = line.split(' ').collect();
                if parts.len() >= 9 {
                    let xy = parts[1];
                    let path = parts[8..].join(" ");

                    let index_status = xy.chars().next().unwrap_or(' ');
                    let worktree_status = xy.chars().nth(1).unwrap_or(' ');

                    // Staged changes
                    if index_status != '.' && index_status != '?' {
                        staged.push(FileChange {
                            path: path.clone(),
                            status: Self::char_to_status(index_status),
                            old_path: None,
                            insertions: None,
                            deletions: None,
                        });
                    }

                    // Worktree changes
                    if worktree_status != '.' && worktree_status != '?' {
                        modified.push(FileChange {
                            path: path.clone(),
                            status: Self::char_to_status(worktree_status),
                            old_path: None,
                            insertions: None,
                            deletions: None,
                        });
                    }
                }
            } else if line.starts_with("? ") {
                // Untracked
                let path = line[2..].to_string();
                untracked.push(FileChange {
                    path,
                    status: FileStatus::Untracked,
                    old_path: None,
                    insertions: None,
                    deletions: None,
                });
            } else if line.starts_with("u ") {
                // Unmerged (conflict)
                let parts: Vec<&str> = line.split(' ').collect();
                if parts.len() >= 11 {
                    let path = parts[10..].join(" ");
                    conflicts.push(FileChange {
                        path,
                        status: FileStatus::Conflicted,
                        old_path: None,
                        insertions: None,
                        deletions: None,
                    });
                }
            }
        }

        // Enrich with diff stats
        self.enrich_with_diff_stats(&mut staged, true)?;
        self.enrich_with_diff_stats(&mut modified, false)?;

        Ok(GitStatus {
            branch,
            ahead,
            behind,
            staged,
            modified,
            untracked,
            conflicts,
        })
    }

    fn char_to_status(c: char) -> FileStatus {
        match c {
            'A' => FileStatus::Added,
            'M' => FileStatus::Modified,
            'D' => FileStatus::Deleted,
            'R' => FileStatus::Renamed,
            'C' => FileStatus::Copied,
            _ => FileStatus::Modified,
        }
    }

    fn get_current_branch(&self) -> Result<String, GitError> {
        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(["branch", "--show-current"])
            .output()?;

        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    }

    fn get_ahead_behind(&self) -> Result<(u32, u32), GitError> {
        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(["rev-list", "--left-right", "--count", "HEAD...@{upstream}"])
            .output()?;

        if output.status.success() {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let parts: Vec<&str> = stdout.trim().split('\t').collect();
            if parts.len() == 2 {
                let ahead = parts[0].parse().unwrap_or(0);
                let behind = parts[1].parse().unwrap_or(0);
                return Ok((ahead, behind));
            }
        }
        Ok((0, 0))
    }

    fn enrich_with_diff_stats(&self, files: &mut Vec<FileChange>, staged: bool) -> Result<(), GitError> {
        let args = if staged {
            vec!["diff", "--cached", "--numstat"]
        } else {
            vec!["diff", "--numstat"]
        };

        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(&args)
            .output()?;

        if output.status.success() {
            let stdout = String::from_utf8_lossy(&output.stdout);
            for line in stdout.lines() {
                let parts: Vec<&str> = line.split('\t').collect();
                if parts.len() >= 3 {
                    let insertions = parts[0].parse().ok();
                    let deletions = parts[1].parse().ok();
                    let path = parts[2];

                    if let Some(file) = files.iter_mut().find(|f| f.path == path) {
                        file.insertions = insertions;
                        file.deletions = deletions;
                    }
                }
            }
        }
        Ok(())
    }

    /// Get file diff
    pub fn get_diff(&self, path: &str, staged: bool) -> Result<FileDiff, GitError> {
        let args = if staged {
            vec!["diff", "--cached", "-U3", "--", path]
        } else {
            vec!["diff", "-U3", "--", path]
        };

        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(&args)
            .output()?;

        let stdout = String::from_utf8_lossy(&output.stdout);
        Ok(self.parse_diff(&stdout, path))
    }

    fn parse_diff(&self, diff_output: &str, path: &str) -> FileDiff {
        let mut hunks = Vec::new();
        let mut current_hunk: Option<DiffHunk> = None;
        let mut old_line = 0u32;
        let mut new_line = 0u32;

        for line in diff_output.lines() {
            if line.starts_with("@@") {
                // Save previous hunk
                if let Some(hunk) = current_hunk.take() {
                    hunks.push(hunk);
                }

                // Parse hunk header: @@ -start,count +start,count @@
                if let Some((old_start, old_count, new_start, new_count)) = Self::parse_hunk_header(line) {
                    old_line = old_start;
                    new_line = new_start;
                    current_hunk = Some(DiffHunk {
                        old_start,
                        old_lines: old_count,
                        new_start,
                        new_lines: new_count,
                        lines: vec![DiffLine {
                            line_type: DiffLineType::Header,
                            content: line.to_string(),
                            old_line_num: None,
                            new_line_num: None,
                        }],
                    });
                }
            } else if let Some(ref mut hunk) = current_hunk {
                let (line_type, old_num, new_num) = if line.starts_with('+') {
                    let n = new_line;
                    new_line += 1;
                    (DiffLineType::Addition, None, Some(n))
                } else if line.starts_with('-') {
                    let n = old_line;
                    old_line += 1;
                    (DiffLineType::Deletion, Some(n), None)
                } else {
                    let on = old_line;
                    let nn = new_line;
                    old_line += 1;
                    new_line += 1;
                    (DiffLineType::Context, Some(on), Some(nn))
                };

                hunk.lines.push(DiffLine {
                    line_type,
                    content: line.to_string(),
                    old_line_num: old_num,
                    new_line_num: new_num,
                });
            }
        }

        if let Some(hunk) = current_hunk {
            hunks.push(hunk);
        }

        FileDiff {
            path: path.to_string(),
            hunks,
            is_binary: diff_output.contains("Binary files"),
            old_mode: None,
            new_mode: None,
        }
    }

    fn parse_hunk_header(line: &str) -> Option<(u32, u32, u32, u32)> {
        // @@ -1,5 +1,7 @@
        let re = regex::Regex::new(r"@@ -(\d+),?(\d*) \+(\d+),?(\d*) @@").ok()?;
        let caps = re.captures(line)?;
        Some((
            caps.get(1)?.as_str().parse().ok()?,
            caps.get(2).map(|m| m.as_str().parse().unwrap_or(1)).unwrap_or(1),
            caps.get(3)?.as_str().parse().ok()?,
            caps.get(4).map(|m| m.as_str().parse().unwrap_or(1)).unwrap_or(1),
        ))
    }

    /// Get commit history
    pub fn get_commits(&self, count: u32) -> Result<Vec<CommitInfo>, GitError> {
        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args([
                "log",
                &format!("-{}", count),
                "--pretty=format:%H|%h|%an|%ae|%ar|%s",
                "--shortstat"
            ])
            .output()?;

        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut commits = Vec::new();
        let mut lines = stdout.lines().peekable();

        while let Some(line) = lines.next() {
            if line.contains('|') {
                let parts: Vec<&str> = line.split('|').collect();
                if parts.len() >= 6 {
                    let mut files_changed = 0u32;

                    // Check for stat line
                    if let Some(stat_line) = lines.peek() {
                        if stat_line.contains("file") {
                            if let Some(num) = stat_line.split_whitespace().next() {
                                files_changed = num.parse().unwrap_or(0);
                            }
                            lines.next();
                        }
                    }

                    commits.push(CommitInfo {
                        hash: parts[0].to_string(),
                        short_hash: parts[1].to_string(),
                        author: parts[2].to_string(),
                        email: parts[3].to_string(),
                        date: parts[4].to_string(),
                        message: parts[5..].join("|"),
                        files_changed,
                    });
                }
            }
        }

        Ok(commits)
    }

    /// Get all branches
    pub fn get_branches(&self) -> Result<Vec<BranchInfo>, GitError> {
        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(["branch", "-a", "-v", "--format=%(HEAD)|%(refname:short)|%(upstream:short)|%(objectname:short)"])
            .output()?;

        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut branches = Vec::new();

        for line in stdout.lines() {
            let parts: Vec<&str> = line.split('|').collect();
            if parts.len() >= 4 {
                branches.push(BranchInfo {
                    name: parts[1].to_string(),
                    is_current: parts[0] == "*",
                    is_remote: parts[1].starts_with("remotes/"),
                    upstream: if parts[2].is_empty() { None } else { Some(parts[2].to_string()) },
                    last_commit: parts[3].to_string(),
                });
            }
        }

        Ok(branches)
    }

    /// Stage files
    pub fn stage_files(&self, paths: Vec<String>) -> Result<(), GitError> {
        let mut args = vec!["add", "--"];
        args.extend(paths.iter().map(|s| s.as_str()));

        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(&args)
            .output()?;

        if !output.status.success() {
            return Err(GitError::CommandFailed(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }
        Ok(())
    }

    /// Unstage files
    pub fn unstage_files(&self, paths: Vec<String>) -> Result<(), GitError> {
        let mut args = vec!["restore", "--staged", "--"];
        args.extend(paths.iter().map(|s| s.as_str()));

        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(&args)
            .output()?;

        if !output.status.success() {
            return Err(GitError::CommandFailed(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }
        Ok(())
    }

    /// Discard changes
    pub fn discard_changes(&self, paths: Vec<String>) -> Result<(), GitError> {
        let mut args = vec!["restore", "--"];
        args.extend(paths.iter().map(|s| s.as_str()));

        let output = Command::new("git")
            .current_dir(&self.repo_path)
            .args(&args)
            .output()?;

        if !output.status.success() {
            return Err(GitError::CommandFailed(
                String::from_utf8_lossy(&output.stderr).to_string()
            ));
        }
        Ok(())
    }

    /// Start file watcher for git status updates
    pub async fn start_watcher(&self) -> Result<(), GitError> {
        let repo_path = self.repo_path.clone();
        let app_handle = self.app_handle.clone();

        tokio::spawn(async move {
            let (tx, mut rx) = mpsc::channel(100);

            let mut watcher = notify::recommended_watcher(move |res: Result<Event, _>| {
                if let Ok(event) = res {
                    let _ = tx.blocking_send(event);
                }
            }).expect("Failed to create watcher");

            watcher.watch(&repo_path, RecursiveMode::Recursive)
                .expect("Failed to watch directory");

            // Debounce timer
            let mut last_emit = std::time::Instant::now();
            let debounce_duration = std::time::Duration::from_millis(500);

            while let Some(_event) = rx.recv().await {
                let now = std::time::Instant::now();
                if now.duration_since(last_emit) >= debounce_duration {
                    last_emit = now;
                    let _ = app_handle.emit("git:status-changed", ());
                }
            }
        });

        Ok(())
    }
}

#[derive(Debug, thiserror::Error)]
pub enum GitError {
    #[error("Git command failed: {0}")]
    CommandFailed(String),
    #[error("IO error: {0}")]
    IoError(#[from] std::io::Error),
    #[error("Not a git repository")]
    NotARepository,
}
```

### 5.2 Git Tauri Commands

```rust
// src-tauri/src/commands/git_commands.rs

use crate::git::manager::{GitManager, GitStatus, CommitInfo, BranchInfo, FileDiff};
use tauri::State;
use std::sync::Arc;
use crate::state::AppState;

#[tauri::command]
pub async fn git_status(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
) -> Result<GitStatus, String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.get_status().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_diff(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
    file_path: String,
    staged: bool,
) -> Result<FileDiff, String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.get_diff(&file_path, staged).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_commits(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
    count: u32,
) -> Result<Vec<CommitInfo>, String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.get_commits(count).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_branches(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
) -> Result<Vec<BranchInfo>, String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.get_branches().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_stage(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
    paths: Vec<String>,
) -> Result<(), String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.stage_files(paths).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_unstage(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
    paths: Vec<String>,
) -> Result<(), String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.unstage_files(paths).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_discard(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
    paths: Vec<String>,
) -> Result<(), String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.discard_changes(paths).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn git_start_watcher(
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
    repo_path: String,
) -> Result<(), String> {
    let manager = GitManager::new(repo_path.into(), app_handle);
    manager.start_watcher().await.map_err(|e| e.to_string())
}
```

### 5.3 Git Store (Zustand)

```typescript
// src/stores/gitStore.ts

import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

interface FileChange {
  path: string;
  status: 'Added' | 'Modified' | 'Deleted' | 'Renamed' | 'Copied' | 'Untracked' | 'Conflicted';
  oldPath?: string;
  insertions?: number;
  deletions?: number;
}

interface GitStatus {
  branch: string;
  ahead: number;
  behind: number;
  staged: FileChange[];
  modified: FileChange[];
  untracked: FileChange[];
  conflicts: FileChange[];
}

interface CommitInfo {
  hash: string;
  shortHash: string;
  author: string;
  email: string;
  date: string;
  message: string;
  filesChanged: number;
}

interface BranchInfo {
  name: string;
  isCurrent: boolean;
  isRemote: boolean;
  upstream?: string;
  lastCommit: string;
}

interface DiffLine {
  lineType: 'Context' | 'Addition' | 'Deletion' | 'Header';
  content: string;
  oldLineNum?: number;
  newLineNum?: number;
}

interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

interface FileDiff {
  path: string;
  hunks: DiffHunk[];
  isBinary: boolean;
}

interface GitStore {
  // State
  repoPath: string | null;
  status: GitStatus | null;
  commits: CommitInfo[];
  branches: BranchInfo[];
  selectedFile: string | null;
  selectedDiff: FileDiff | null;
  isLoading: boolean;
  activeTab: 'changes' | 'history' | 'branches';

  // Actions
  setRepoPath: (path: string) => void;
  fetchStatus: () => Promise<void>;
  fetchCommits: (count?: number) => Promise<void>;
  fetchBranches: () => Promise<void>;
  fetchDiff: (filePath: string, staged: boolean) => Promise<void>;
  stageFiles: (paths: string[]) => Promise<void>;
  unstageFiles: (paths: string[]) => Promise<void>;
  discardChanges: (paths: string[]) => Promise<void>;
  setSelectedFile: (path: string | null) => void;
  setActiveTab: (tab: 'changes' | 'history' | 'branches') => void;
  startWatcher: () => Promise<void>;
  setupEventListeners: () => Promise<void>;
}

export const useGitStore = create<GitStore>((set, get) => ({
  repoPath: null,
  status: null,
  commits: [],
  branches: [],
  selectedFile: null,
  selectedDiff: null,
  isLoading: false,
  activeTab: 'changes',

  setRepoPath: (path) => set({ repoPath: path }),

  fetchStatus: async () => {
    const { repoPath } = get();
    if (!repoPath) return;

    set({ isLoading: true });
    try {
      const status = await invoke<GitStatus>('git_status', { repoPath });
      set({ status, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch git status:', error);
      set({ isLoading: false });
    }
  },

  fetchCommits: async (count = 50) => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      const commits = await invoke<CommitInfo[]>('git_commits', { repoPath, count });
      set({ commits });
    } catch (error) {
      console.error('Failed to fetch commits:', error);
    }
  },

  fetchBranches: async () => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      const branches = await invoke<BranchInfo[]>('git_branches', { repoPath });
      set({ branches });
    } catch (error) {
      console.error('Failed to fetch branches:', error);
    }
  },

  fetchDiff: async (filePath, staged) => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      const diff = await invoke<FileDiff>('git_diff', { repoPath, filePath, staged });
      set({ selectedDiff: diff, selectedFile: filePath });
    } catch (error) {
      console.error('Failed to fetch diff:', error);
    }
  },

  stageFiles: async (paths) => {
    const { repoPath, fetchStatus } = get();
    if (!repoPath) return;

    try {
      await invoke('git_stage', { repoPath, paths });
      await fetchStatus();
    } catch (error) {
      console.error('Failed to stage files:', error);
    }
  },

  unstageFiles: async (paths) => {
    const { repoPath, fetchStatus } = get();
    if (!repoPath) return;

    try {
      await invoke('git_unstage', { repoPath, paths });
      await fetchStatus();
    } catch (error) {
      console.error('Failed to unstage files:', error);
    }
  },

  discardChanges: async (paths) => {
    const { repoPath, fetchStatus } = get();
    if (!repoPath) return;

    try {
      await invoke('git_discard', { repoPath, paths });
      await fetchStatus();
    } catch (error) {
      console.error('Failed to discard changes:', error);
    }
  },

  setSelectedFile: (path) => set({ selectedFile: path }),

  setActiveTab: (tab) => set({ activeTab: tab }),

  startWatcher: async () => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      await invoke('git_start_watcher', { repoPath });
    } catch (error) {
      console.error('Failed to start git watcher:', error);
    }
  },

  setupEventListeners: async () => {
    await listen('git:status-changed', () => {
      get().fetchStatus();
    });
  },
}));
```

### 5.4 Updated Directory Structure

```
agentforge/
├── src-tauri/
│   └── src/
│       ├── agents/
│       ├── commands/
│       │   ├── agent_commands.rs
│       │   ├── workspace_commands.rs
│       │   └── git_commands.rs      # NEW
│       ├── git/                      # NEW
│       │   ├── mod.rs
│       │   └── manager.rs
│       ├── workspace/
│       └── state.rs
├── src/
│   ├── components/
│   │   ├── AgentTerminal.tsx
│   │   ├── AgentPanel.tsx
│   │   ├── OrchestratorPanel.tsx
│   │   ├── git/                      # NEW
│   │   │   ├── GitPanel.tsx
│   │   │   ├── FileTree.tsx
│   │   │   ├── DiffViewer.tsx
│   │   │   ├── CommitHistory.tsx
│   │   │   ├── BranchSelector.tsx
│   │   │   └── ChangeIndicator.tsx
│   │   └── Layout.tsx
│   ├── stores/
│   │   ├── agentStore.ts
│   │   ├── sessionStore.ts
│   │   └── gitStore.ts               # NEW
│   └── hooks/
│       ├── useAgent.ts
│       ├── useTauriEvents.ts
│       └── useGit.ts                 # NEW
```

---

## Future Phases Preview

### Phase 2: Advanced Orchestration
- Task queue with priority scheduling
- Agent-to-agent communication
- Shared context/memory between agents
- MCP server integration

### Phase 3: Multi-Provider Support
- Gemini Code Assist integration
- OpenAI Codex integration
- Provider-agnostic abstraction layer
- Unified prompt management

### Phase 4: Collaboration Features
- Team workspace sharing
- Agent template library
- Execution history and replay
- Cost tracking and budgets

---

## Technical Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| PTY cross-platform differences | Use portable-pty which abstracts platform differences |
| High memory with many agents | Implement agent pooling, lazy output buffering |
| Claude Code CLI changes | Pin to specific version, abstract CLI interface |
| Tauri 2.0 breaking changes | Lock dependencies, follow migration guides |
| xterm.js performance | Use WebGL addon, batch writes, virtual scrolling |

---

## Success Criteria

Phase 1 is complete when (Updated for Worktree-Centric Architecture):
1. ✅ User can open a git repository as a project
2. ✅ User can create managed worktrees with branch names
3. ✅ User can spawn Claude Code agents in external Ghostty terminals
4. ✅ Agents are linked to worktrees for isolated work
5. ✅ Application runs on macOS (Tauri handles cross-platform)
6. ✅ Memory usage significantly reduced (no embedded terminals)
7. ✅ Startup time under 1 second
8. ✅ DiffViewer shows modified/staged/untracked files per worktree
9. ✅ User can view diffs for any changed file
10. ✅ User can stage, unstage files from UI
11. ✅ Git status updates via polling (every 5 seconds)
12. ✅ User can commit staged changes with message
13. ✅ User can merge worktree branch back to base
14. ✅ Worktree cleanup on merge (removes worktree and branch)

## Architecture Note

**Major pivot completed**: The original embedded terminal design (xterm.js + portable-pty)
was replaced with a worktree-centric architecture inspired by Agentastic:
- Agents run in external Ghostty terminal windows
- Main UI focuses on code review (diff viewer, staging, commits)
- Each worktree is an isolated workspace for one agent
- Merge functionality brings changes back to base branch

See `~/.claude/plans/lively-napping-hennessy.md` for the detailed architecture plan.
