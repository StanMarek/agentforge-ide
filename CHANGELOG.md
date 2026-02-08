# Changelog

All notable changes to AgentForge will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0-alpha.1] - 2026-02-07

### Added

- Multi-agent orchestration with parallel Claude Code instances
- Dual output mode: structured JSON stream (primary) and PTY terminal (fallback)
- V3 three-panel chat layout (LeftSidebar | MainChat | RightSidebar)
- Chat UI with markdown rendering (react-markdown + prismjs syntax highlighting)
- Tool use cards with expand/collapse and status indicators
- Permission denial detection and approve/deny cards
- Quick response buttons for common agent interactions
- Input request banner for agents waiting on user input
- Agent status detection from JSON events (Working, WaitingForPermission, Completed)
- Git integration panel (status, diff, stage, unstage, commit)
- Workspace management via Git worktrees
- Keyboard shortcuts (Cmd+1-9 switch agents, Cmd+J focus next, Cmd+Shift+N spawn)
- Session persistence
- Legacy terminal grid layout (switchable via VITE_UI_MODE env var)

### Infrastructure

- Tauri 2.0 (Rust) backend with Tokio async runtime
- React 19 + TypeScript + Vite 6 frontend
- Zustand state management
- Tailwind CSS 4 styling
- react-resizable-panels layout

[Unreleased]: https://github.com/AgenticIDE/agentic-ide/compare/v0.1.0-alpha.1...HEAD
[0.1.0-alpha.1]: https://github.com/AgenticIDE/agentic-ide/releases/tag/v0.1.0-alpha.1
