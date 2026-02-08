# Post-Migration Stabilization + Public-Ready Cleanup

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Prepare the AgentForge repository for public release after completing the migration plan — structured docs, archived design artifacts, GitHub Issues/Projects setup, minimal CI, and a basic macOS release strategy with SemVer pre-releases.

**Architecture:** No runtime or IPC changes. This plan restructures documentation, adds OSS governance files, sets up CI, and defines a release workflow. All design artifacts are archived (not deleted) into organized directories.

**Tech Stack:** GitHub Actions (CI), GitHub Issue Templates (YAML), Keep a Changelog format, SemVer 0.x versioning with `-alpha`/`-beta` tags, MIT license.

**Assumptions:**
- License: MIT
- Release target: macOS only (no notarization initially)
- Distribution: GitHub Releases
- Versioning: SemVer `0.x` with `-alpha.N` / `-beta.N` tags
- CI: Minimal (lint + build on PRs and `master`)
- GitHub Projects: docs + issue templates only (no automation)
- Terminal fallback remains documented as supported for 2+ weeks post-launch

---

## Current State (Audit Summary)

| Item | Status |
|------|--------|
| Version | `0.1.0` across `package.json`, `tauri.conf.json`, `Cargo.toml` |
| README.md | Does not exist |
| LICENSE | Does not exist |
| CONTRIBUTING.md | Does not exist |
| CODE_OF_CONDUCT.md | Does not exist |
| SECURITY.md | Does not exist |
| CHANGELOG.md | Does not exist |
| `.github/` directory | Does not exist |
| `Cargo.lock` | At `src-tauri/Cargo.lock`, currently gitignored |
| `tsconfig.tsbuildinfo` | Exists in root, not gitignored |
| `.claude/` | Not gitignored |
| HTML mockups | 6 files in project root |
| SVG assets | 2 files in project root (`agentforge-architecture.svg`, `app-icon.svg`) |
| Legacy plans | `AGENT_ORCHESTRATOR_PHASE1_PLAN.md`, `MIGRATION_PLAN.md` in root |
| `docs/` | `claude-json-format.md`, `json-samples/` (6 JSONL files), `plans/` (3 existing plans) |

---

## Task 1: Update .gitignore

**Files:**
- Modify: `.gitignore`

**Step 1: Add `.claude/` and `tsconfig.tsbuildinfo` to `.gitignore`, remove `src-tauri/Cargo.lock` ignore**

Edit `.gitignore` to become:

```gitignore
# Dependencies
node_modules/

# Build outputs
dist/
src-tauri/target/

# IDE
.idea/
.vscode/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Logs
*.log
npm-debug.log*

# Environment
.env
.env.local
.env.*.local

# TypeScript build cache
tsconfig.tsbuildinfo

# Claude Code local config
.claude/

# Git worktrees
.worktrees/
```

Changes:
- Removed `src-tauri/Cargo.lock` from ignore (we want to track it)
- Added `tsconfig.tsbuildinfo`
- Added `.claude/`

**Step 2: Verify the change**

Run: `git diff .gitignore`
Expected: Shows removal of `src-tauri/Cargo.lock` line, addition of `tsconfig.tsbuildinfo` and `.claude/` lines.

**Step 3: Commit**

```bash
git add .gitignore
git commit -m "🔧 Update .gitignore: track Cargo.lock, ignore .claude/ and tsbuildinfo"
```

---

## Task 2: Track Cargo.lock

**Files:**
- Track: `src-tauri/Cargo.lock`

**Step 1: Add Cargo.lock to git tracking**

Since `.gitignore` no longer ignores it (from Task 1), force-add it:

```bash
git add -f src-tauri/Cargo.lock
```

**Step 2: Verify**

Run: `git status`
Expected: `src-tauri/Cargo.lock` shows as new file staged.

**Step 3: Commit**

```bash
git commit -m "🔧 Track Cargo.lock for reproducible builds"
```

---

## Task 3: Create Archive Directory Structure

**Files:**
- Create directory: `docs/archive/design/`
- Create directory: `docs/archive/plans/`

**Step 1: Create the archive directories**

```bash
mkdir -p docs/archive/design
mkdir -p docs/archive/plans
```

**Step 2: Move HTML mockups into `docs/archive/design/`**

```bash
git mv agentforge-mockup.html docs/archive/design/agentforge-mockup.html
git mv agentforge-mockup-v2.html docs/archive/design/agentforge-mockup-v2.html
git mv agentforge-mockup-v3-chat.html docs/archive/design/agentforge-mockup-v3-chat.html
git mv agentforge-mockup-v3-input-state.html docs/archive/design/agentforge-mockup-v3-input-state.html
git mv agentforge-states.html docs/archive/design/agentforge-states.html
git mv agentforge-git-components.html docs/archive/design/agentforge-git-components.html
```

**Step 3: Move SVG assets into `docs/archive/design/`**

```bash
git mv agentforge-architecture.svg docs/archive/design/agentforge-architecture.svg
git mv app-icon.svg docs/archive/design/app-icon.svg
```

**Step 4: Move legacy plan documents into `docs/archive/plans/`**

```bash
git mv AGENT_ORCHESTRATOR_PHASE1_PLAN.md docs/archive/plans/agent-orchestrator-phase1-plan.md
git mv MIGRATION_PLAN.md docs/archive/plans/2026-02-migration-plan.md
```

**Step 5: Move claude-json-format.md to stay in docs/ (just lowercase rename)**

```bash
git mv docs/claude-json-format.md docs/claude-json-format.md
```

(This file stays in `docs/` — no move needed since it's already there. Skip this step.)

**Step 6: Verify all moves**

Run: `git status`
Expected: All 8 renames shown as staged. No HTML/SVG files remain in project root (except `index.html` which is Tauri's entry point).

**Step 7: Commit**

```bash
git commit -m "📝 Archive design mockups and legacy plans into docs/archive/"
```

---

## Task 4: Update CLAUDE.md References

**Files:**
- Modify: `CLAUDE.md`

After moving files in Task 3, update all references in CLAUDE.md.

**Step 1: Update the "UI Reference Files" section**

Find this section in `CLAUDE.md`:
```markdown
## UI Reference Files

- `agentforge-mockup-v3-chat.html` — V3 chat layout design (primary)
- `agentforge-mockup-v3-input-state.html` — Permission cards, input states
- `agentforge-mockup-v2.html` — Legacy terminal grid design
- `agentforge-states.html` — Component state variations
- `agentforge-git-components.html` — Git panel design
```

Replace with:
```markdown
## UI Reference Files

Archived in `docs/archive/design/`:

- `agentforge-mockup-v3-chat.html` — V3 chat layout design (primary)
- `agentforge-mockup-v3-input-state.html` — Permission cards, input states
- `agentforge-mockup-v2.html` — Legacy terminal grid design
- `agentforge-states.html` — Component state variations
- `agentforge-git-components.html` — Git panel design
- `agentforge-architecture.svg` — Architecture diagram
- `app-icon.svg` — Application icon
```

**Step 2: Update the "Project Management" section**

Find:
```markdown
- Migration plan: `MIGRATION_PLAN.md` (Phases 0-3 complete, Phase 4: Git UI next)
- Original plan: `AGENT_ORCHESTRATOR_PHASE1_PLAN.md`
- JSON format docs: `docs/claude-json-format.md`
```

Replace with:
```markdown
- Migration plan: `docs/archive/plans/2026-02-migration-plan.md` (Phases 0-4 complete)
- Original plan: `docs/archive/plans/agent-orchestrator-phase1-plan.md`
- JSON format docs: `docs/claude-json-format.md`
```

**Step 3: Update the Directory Structure section**

In the directory structure tree, update the `docs/` section to reflect the new layout:

Find:
```
├── docs/
│   ├── claude-json-format.md          # Claude --output-format stream-json documentation
│   └── json-samples/                  # Captured JSON output samples
```

Replace with:
```
├── docs/
│   ├── claude-json-format.md          # Claude --output-format stream-json documentation
│   ├── json-samples/                  # Captured JSON output samples
│   ├── plans/                         # Implementation plans
│   └── archive/                       # Archived design artifacts & completed plans
│       ├── design/                    # HTML mockups, SVGs
│       └── plans/                     # Completed phase plans
```

Also remove these lines from the root level of the tree (they no longer exist in root):
```
├── MIGRATION_PLAN.md                   # Terminal → Chat architecture migration plan
├── AGENT_ORCHESTRATOR_PHASE1_PLAN.md   # Original Phase 1 plan
```

**Step 4: Verify no broken references remain**

Run: `grep -rn "MIGRATION_PLAN.md\|AGENT_ORCHESTRATOR_PHASE1_PLAN.md" CLAUDE.md`
Expected: Only the updated `docs/archive/plans/` references remain.

**Step 5: Commit**

```bash
git add CLAUDE.md
git commit -m "📝 Update CLAUDE.md references for archived files"
```

---

## Task 5: Update GEMINI.md References

**Files:**
- Modify: `GEMINI.md`

**Step 1: Update any file path references in GEMINI.md**

Search for references to moved files and update them to point to `docs/archive/design/` and `docs/archive/plans/`. Also update any references to `MIGRATION_PLAN.md` or `AGENT_ORCHESTRATOR_PHASE1_PLAN.md`.

Specifically look for and update:
- Any mockup HTML references → prefix with `docs/archive/design/`
- `MIGRATION_PLAN.md` → `docs/archive/plans/2026-02-migration-plan.md`
- `AGENT_ORCHESTRATOR_PHASE1_PLAN.md` → `docs/archive/plans/agent-orchestrator-phase1-plan.md`

**Step 2: Commit**

```bash
git add GEMINI.md
git commit -m "📝 Update GEMINI.md references for archived files"
```

---

## Task 6: Add MIT License

**Files:**
- Create: `LICENSE`

**Step 1: Create LICENSE file**

Write the MIT license with year 2026 and "AgentForge Contributors":

```
MIT License

Copyright (c) 2026 AgentForge Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

**Step 2: Commit**

```bash
git add LICENSE
git commit -m "📝 Add MIT license"
```

---

## Task 7: Add CONTRIBUTING.md

**Files:**
- Create: `CONTRIBUTING.md`

**Step 1: Create CONTRIBUTING.md**

```markdown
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
```

**Step 2: Commit**

```bash
git add CONTRIBUTING.md
git commit -m "📝 Add CONTRIBUTING.md"
```

---

## Task 8: Add CODE_OF_CONDUCT.md

**Files:**
- Create: `CODE_OF_CONDUCT.md`

**Step 1: Create CODE_OF_CONDUCT.md using Contributor Covenant v2.1**

Write the standard Contributor Covenant v2.1 text with contact email `conduct@agentforge.dev` (placeholder — update before going live if a real email is available).

The full text is available at https://www.contributor-covenant.org/version/2/1/code_of_conduct/ — use the standard markdown version.

**Step 2: Commit**

```bash
git add CODE_OF_CONDUCT.md
git commit -m "📝 Add Contributor Covenant Code of Conduct"
```

---

## Task 9: Add SECURITY.md

**Files:**
- Create: `SECURITY.md`

**Step 1: Create SECURITY.md**

```markdown
# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅ Current |

## Reporting a Vulnerability

If you discover a security vulnerability, please report it responsibly:

1. **Do not** open a public issue
2. Email **security@agentforge.dev** (placeholder — update with real contact)
3. Include:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
4. Allow up to 72 hours for an initial response

## Scope

AgentForge spawns external processes (`claude` CLI) and manages PTY sessions. Security concerns related to:

- Process isolation and sandboxing
- Input injection via agent stdin
- IPC message validation between frontend and backend
- File system access through Tauri commands

are particularly relevant and appreciated.
```

**Step 2: Commit**

```bash
git add SECURITY.md
git commit -m "📝 Add SECURITY.md"
```

---

## Task 10: Add CHANGELOG.md

**Files:**
- Create: `CHANGELOG.md`

**Step 1: Create CHANGELOG.md following Keep a Changelog format**

```markdown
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

[Unreleased]: https://github.com/YOUR_USERNAME/agentic-ide/compare/v0.1.0-alpha.1...HEAD
[0.1.0-alpha.1]: https://github.com/YOUR_USERNAME/agentic-ide/releases/tag/v0.1.0-alpha.1
```

> **Note:** Replace `YOUR_USERNAME` with the actual GitHub username before publishing.

**Step 2: Commit**

```bash
git add CHANGELOG.md
git commit -m "📝 Add CHANGELOG.md (Keep a Changelog format)"
```

---

## Task 11: Add README.md

**Files:**
- Create: `README.md`

**Step 1: Create README.md**

```markdown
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
git clone https://github.com/YOUR_USERNAME/agentic-ide.git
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

- [GitHub Project Board](https://github.com/YOUR_USERNAME/agentic-ide/projects) — Feature tracking and triage
- **Labels:** `bug`, `enhancement`, `documentation`, `good first issue`, `help wanted`

## License

[MIT](LICENSE)
```

> **Note:** Replace `YOUR_USERNAME` with the actual GitHub username before publishing.

**Step 2: Commit**

```bash
git add README.md
git commit -m "📝 Add README.md"
```

---

## Task 12: Add GitHub Issue Templates

**Files:**
- Create: `.github/ISSUE_TEMPLATE/bug_report.yml`
- Create: `.github/ISSUE_TEMPLATE/feature_request.yml`
- Create: `.github/ISSUE_TEMPLATE/config.yml`

**Step 1: Create `.github/ISSUE_TEMPLATE/bug_report.yml`**

```yaml
name: Bug Report
description: Report a bug in AgentForge
title: "[Bug]: "
labels: ["bug"]
body:
  - type: markdown
    attributes:
      value: |
        Thanks for reporting a bug! Please fill in the details below.

  - type: textarea
    id: description
    attributes:
      label: Description
      description: What happened?
      placeholder: A clear description of the bug.
    validations:
      required: true

  - type: textarea
    id: steps
    attributes:
      label: Steps to Reproduce
      description: How can we reproduce this?
      placeholder: |
        1. Open AgentForge
        2. Spawn an agent with '...'
        3. Click '...'
        4. See error
    validations:
      required: true

  - type: textarea
    id: expected
    attributes:
      label: Expected Behavior
      description: What did you expect to happen?
    validations:
      required: true

  - type: textarea
    id: actual
    attributes:
      label: Actual Behavior
      description: What actually happened?
    validations:
      required: true

  - type: input
    id: version
    attributes:
      label: AgentForge Version
      description: "Run: look at the title bar or check package.json"
      placeholder: "0.1.0-alpha.1"
    validations:
      required: true

  - type: dropdown
    id: os
    attributes:
      label: Operating System
      options:
        - macOS 15 (Sequoia)
        - macOS 14 (Sonoma)
        - macOS 13 (Ventura)
        - Other (specify in description)
    validations:
      required: true

  - type: textarea
    id: logs
    attributes:
      label: Logs / Screenshots
      description: Paste any relevant logs or screenshots.
```

**Step 2: Create `.github/ISSUE_TEMPLATE/feature_request.yml`**

```yaml
name: Feature Request
description: Suggest a new feature or improvement
title: "[Feature]: "
labels: ["enhancement"]
body:
  - type: markdown
    attributes:
      value: |
        Thanks for suggesting a feature! Please describe your idea below.

  - type: textarea
    id: problem
    attributes:
      label: Problem
      description: What problem does this solve?
      placeholder: "I'm always frustrated when..."
    validations:
      required: true

  - type: textarea
    id: solution
    attributes:
      label: Proposed Solution
      description: How should this work?
    validations:
      required: true

  - type: textarea
    id: alternatives
    attributes:
      label: Alternatives Considered
      description: Any other approaches you've thought about?

  - type: textarea
    id: context
    attributes:
      label: Additional Context
      description: Screenshots, mockups, or references.
```

**Step 3: Create `.github/ISSUE_TEMPLATE/config.yml`**

```yaml
blank_issues_enabled: true
contact_links:
  - name: Discussions
    url: https://github.com/YOUR_USERNAME/agentic-ide/discussions
    about: Ask questions and share ideas
```

> **Note:** Replace `YOUR_USERNAME` before publishing.

**Step 4: Commit**

```bash
git add .github/
git commit -m "📝 Add GitHub issue templates (bug report + feature request)"
```

---

## Task 13: Add GitHub Actions CI

**Files:**
- Create: `.github/workflows/ci.yml`

**Step 1: Create `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [master]
  pull_request:
    branches: [master]

jobs:
  lint-and-build:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Setup Rust
        uses: dtolnay/rust-toolchain@stable

      - name: Rust cache
        uses: swatinem/rust-cache@v2
        with:
          workspaces: src-tauri

      - name: Install frontend dependencies
        run: npm ci

      - name: Lint (ESLint)
        run: npm run lint

      - name: Lint (Clippy)
        run: cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings

      - name: Check formatting (Prettier)
        run: npm run format:check

      - name: Check formatting (rustfmt)
        run: cargo fmt --manifest-path src-tauri/Cargo.toml --check

      - name: Build frontend
        run: npm run build

      - name: Build Tauri app
        uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        with:
          args: --ci
```

**Step 2: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "🔧 Add GitHub Actions CI (lint + build on macOS)"
```

---

## Task 14: Add Release Checklist Document

**Files:**
- Create: `docs/release.md`

**Step 1: Create `docs/release.md`**

```markdown
# Release Process

## Versioning

AgentForge uses [Semantic Versioning](https://semver.org/) in the `0.x` range:

- **0.1.0-alpha.N** — Early development, expect breaking changes
- **0.1.0-beta.N** — Feature-complete for a milestone, stabilizing
- **0.1.0** — Stable milestone release

## Release Checklist

### 1. Bump Version

Update the version string in **all three** files:

| File | Field |
|------|-------|
| `package.json` | `"version"` |
| `src-tauri/tauri.conf.json` | `"version"` |
| `src-tauri/Cargo.toml` | `version` under `[package]` |

### 2. Update CHANGELOG.md

Move items from `[Unreleased]` to a new version section with today's date.

### 3. Commit the Version Bump

```bash
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml CHANGELOG.md
git commit -m "🔖 Release vX.Y.Z-alpha.N"
```

### 4. Build

```bash
npm run tauri build
```

The built `.dmg` and `.app` will be in `src-tauri/target/release/bundle/`.

### 5. Tag and Push

```bash
git tag vX.Y.Z-alpha.N
git push origin master --tags
```

### 6. Create GitHub Release

1. Go to **Releases** → **Draft a new release**
2. Select the tag `vX.Y.Z-alpha.N`
3. Title: `AgentForge vX.Y.Z-alpha.N`
4. Body: Copy the relevant CHANGELOG.md section
5. Attach the `.dmg` file from `src-tauri/target/release/bundle/dmg/`
6. Check **"Set as a pre-release"** for alpha/beta tags
7. Publish

## macOS Notarization (Future)

Notarization is **deferred** for initial releases. Users will need to right-click → Open to bypass Gatekeeper.

Future steps:
1. Obtain an Apple Developer ID certificate
2. Configure `tauri.conf.json` signing settings
3. Add notarization to the CI/CD pipeline using `tauri-apps/tauri-action`
4. Move from `.dmg`-only to a signed + notarized `.dmg`

## Distribution

- **Current:** GitHub Releases (unsigned `.dmg`)
- **Future:** Signed + notarized `.dmg`, potential Homebrew cask
```

**Step 2: Commit**

```bash
git add docs/release.md
git commit -m "📝 Add release process documentation"
```

---

## Task 15: Final Verification

**Step 1: Verify git status is clean**

Run: `git status -sb`
Expected: `## master` with no uncommitted changes.

**Step 2: Verify no HTML mockups remain in root**

Run: `ls *.html`
Expected: Only `index.html` (Tauri entry point).

**Step 3: Verify tsconfig.tsbuildinfo is untracked**

Run: `git ls-files tsconfig.tsbuildinfo`
Expected: Empty output (not tracked).

**Step 4: Verify .claude/ would be ignored**

Run: `git check-ignore .claude/`
Expected: `.claude/` is printed (ignored).

**Step 5: Verify Cargo.lock is tracked**

Run: `git ls-files src-tauri/Cargo.lock`
Expected: `src-tauri/Cargo.lock` is printed (tracked).

**Step 6: Verify all new files exist**

Run: `ls LICENSE CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md CHANGELOG.md README.md`
Expected: All 6 files listed without error.

**Step 7: Verify GitHub templates exist**

Run: `ls .github/ISSUE_TEMPLATE/`
Expected: `bug_report.yml  config.yml  feature_request.yml`

**Step 8: Verify CI workflow exists**

Run: `ls .github/workflows/ci.yml`
Expected: File exists.

**Step 9: Run lint and build checks**

```bash
npm run lint
npm run build
```

Expected: Both pass without errors.

**Step 10: Commit verification notes (optional)**

If any fixups were needed, commit them:

```bash
git add -A
git commit -m "🔧 Final cleanup after public-ready verification"
```

---

## Summary of All Commits

| # | Message | Files |
|---|---------|-------|
| 1 | 🔧 Update .gitignore: track Cargo.lock, ignore .claude/ and tsbuildinfo | `.gitignore` |
| 2 | 🔧 Track Cargo.lock for reproducible builds | `src-tauri/Cargo.lock` |
| 3 | 📝 Archive design mockups and legacy plans into docs/archive/ | 10 file moves |
| 4 | 📝 Update CLAUDE.md references for archived files | `CLAUDE.md` |
| 5 | 📝 Update GEMINI.md references for archived files | `GEMINI.md` |
| 6 | 📝 Add MIT license | `LICENSE` |
| 7 | 📝 Add CONTRIBUTING.md | `CONTRIBUTING.md` |
| 8 | 📝 Add Contributor Covenant Code of Conduct | `CODE_OF_CONDUCT.md` |
| 9 | 📝 Add SECURITY.md | `SECURITY.md` |
| 10 | 📝 Add CHANGELOG.md (Keep a Changelog format) | `CHANGELOG.md` |
| 11 | 📝 Add README.md | `README.md` |
| 12 | 📝 Add GitHub issue templates (bug report + feature request) | `.github/ISSUE_TEMPLATE/*` |
| 13 | 🔧 Add GitHub Actions CI (lint + build on macOS) | `.github/workflows/ci.yml` |
| 14 | 📝 Add release process documentation | `docs/release.md` |
| 15 | 🔧 Final cleanup after public-ready verification | (if needed) |

---

## Post-Plan: Stabilization QA Checklist (Manual)

Before tagging `v0.1.0-alpha.1`, manually verify:

- [ ] `cargo tauri dev` launches successfully
- [ ] Spawn 2-3 agents simultaneously — all show in left sidebar
- [ ] Agent output streams in real-time (JSON mode)
- [ ] Tool use cards render with expand/collapse
- [ ] Permission denial cards appear and approve/deny works
- [ ] Input request banner appears when agent needs input
- [ ] Keyboard shortcuts work (Cmd+1-9, Cmd+J, Cmd+Shift+N)
- [ ] Git panel shows status/diff correctly
- [ ] Terminal fallback mode works (switch via view toggle)
- [ ] Agent stop/restart works cleanly
- [ ] Session persistence works (restart app, agents listed)
- [ ] No console errors in DevTools during normal operation
