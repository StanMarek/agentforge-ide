# Contributing to AgentForge

Thank you for your interest in contributing to AgentForge!

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/<your-username>/agentic-ide.git`
3. Install prerequisites:
   - [Rust](https://rustup.rs/) (stable)
   - [Node.js](https://nodejs.org/) (v20+)
   - [Tauri 2.0 prerequisites](https://v2.tauri.app/start/prerequisites/)
4. Install dependencies: `npm install`
5. Start development: `cargo tauri dev`

## Development Workflow

1. Create a feature branch: `git checkout -b feature/your-feature`
2. Make your changes
3. Run checks:
   ```bash
   npm run lint
   npm run build
   cargo clippy
   cargo fmt --check
   ```
4. Commit using [gitmoji](https://gitmoji.dev/) convention (see CLAUDE.md)
5. Open a pull request against `master`

## Commit Convention

We use gitmoji prefixes:

| Emoji | Code | Use |
|-------|------|-----|
| ✨ | `:sparkles:` | New feature |
| 🐛 | `:bug:` | Bug fix |
| 📝 | `:memo:` | Documentation |
| ♻️ | `:recycle:` | Refactor |
| 🔧 | `:wrench:` | Configuration |

## Reporting Issues

- Use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.yml) for bugs
- Use the [feature request template](.github/ISSUE_TEMPLATE/feature_request.yml) for ideas

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md).
