# Phase 2 Completion Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Complete the remaining ~15% of Phase 2 (Chat UI) from the migration plan — QuickResponses component, view mode toggle, syntax highlighting, and component re-exports.

**Architecture:** Five independent tasks that fill gaps in the existing chat UI. Each task touches 1-3 files and has no cross-task dependencies (except Task 4 depends on Task 2). The existing ChatPanel, PermissionCard, and store infrastructure are solid — we're adding missing pieces on top.

**Tech Stack:** React 19, TypeScript, Zustand, Tailwind CSS 4, Prism.js (via prismjs package for lightweight syntax highlighting)

---

### Task 1: Add Syntax Highlighting to CodeBlock

**Files:**
- Modify: `src/components/chat/CodeBlock.tsx` (entire file — 29 lines)
- Create: `src/styles/prism-agentforge.css`
- Modify: `src/main.tsx` (add CSS import)
- Modify: `package.json:16-26` (add dependency)

**Step 1: Install prismjs**

```bash
npm install prismjs
npm install -D @types/prismjs
```

Why prismjs over react-syntax-highlighter: prismjs is ~15KB vs react-syntax-highlighter ~200KB+. CodeBlock just needs static highlighting, not a heavy wrapper.

**Step 2: Rewrite CodeBlock with Prism highlighting**

Replace the entire content of `src/components/chat/CodeBlock.tsx` with:

```tsx
/**
 * CodeBlock - Code display with syntax highlighting via Prism.js.
 *
 * Uses v3 warm muted palette.
 *
 * Security note: dangerouslySetInnerHTML is safe here because Prism.highlight()
 * generates HTML from code strings using its own grammar tokenizer — it does NOT
 * pass through arbitrary user HTML. The input is always a code string, never
 * user-generated HTML content.
 */

import { useMemo } from "react";
import Prism from "prismjs";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-json";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-rust";
import "prismjs/components/prism-python";
import "prismjs/components/prism-css";
import "prismjs/components/prism-markdown";

interface CodeBlockProps {
  code: string;
  language?: string;
  maxHeight?: string;
}

export function CodeBlock({
  code,
  language,
  maxHeight = "200px",
}: CodeBlockProps) {
  const html = useMemo(() => {
    const lang = language && Prism.languages[language] ? language : undefined;
    if (lang) {
      return Prism.highlight(code, Prism.languages[lang], lang);
    }
    return null;
  }, [code, language]);

  return (
    <div
      className="rounded overflow-auto bg-[#161616] p-3"
      style={{ maxHeight }}
    >
      {html ? (
        <pre className="text-xs font-mono whitespace-pre-wrap m-0">
          <code dangerouslySetInnerHTML={{ __html: html }} />
        </pre>
      ) : (
        <pre className="text-xs text-[#a0a0a0] font-mono whitespace-pre-wrap m-0">
          {code}
        </pre>
      )}
    </div>
  );
}
```

**Step 3: Add Prism theme CSS**

Create `src/styles/prism-agentforge.css`:

```css
/* Prism.js theme for AgentForge - warm muted palette */
.token.comment,
.token.prolog,
.token.doctype,
.token.cdata { color: #606060; }
.token.punctuation { color: #a0a0a0; }
.token.property,
.token.tag,
.token.constant,
.token.symbol,
.token.deleted { color: #c06060; }
.token.boolean,
.token.number { color: #c9775a; }
.token.selector,
.token.attr-name,
.token.string,
.token.char,
.token.builtin,
.token.inserted { color: #5a9a50; }
.token.operator,
.token.entity,
.token.url { color: #50a0a0; }
.token.atrule,
.token.attr-value,
.token.keyword { color: #5090c0; }
.token.function,
.token.class-name { color: #c0b060; }
.token.regex,
.token.important,
.token.variable { color: #a080b0; }
```

**Step 4: Import CSS in main entry**

Add to `src/main.tsx` (at the top with other imports):

```typescript
import "./styles/prism-agentforge.css";
```

**Step 5: Verify build**

```bash
npx tsc --noEmit && npm run lint
```

Expected: No errors.

**Step 6: Commit**

```bash
git add src/components/chat/CodeBlock.tsx src/styles/prism-agentforge.css src/main.tsx package.json package-lock.json
git commit -m "✨ Add syntax highlighting to CodeBlock with Prism.js"
```

---

### Task 2: Create QuickResponses Component

**Files:**
- Create: `src/components/chat/QuickResponses.tsx`
- Modify: `src/components/chat/index.ts:1-13` (add export)
- Modify: `src/components/chat/ChatPanel.tsx:142-153` (integrate between PermissionCard and ChatInput)

**Step 1: Create QuickResponses component**

Create `src/components/chat/QuickResponses.tsx`:

```tsx
/**
 * QuickResponses - Context-aware quick response buttons.
 *
 * Shows suggested actions based on agent status (permission requests, etc.).
 * From v3-input-state mockup design.
 */

interface QuickResponseOption {
  label: string;
  message: string;
  variant?: "approve" | "default";
}

interface QuickResponsesProps {
  options: QuickResponseOption[];
  onSelect: (message: string) => void;
}

export function QuickResponses({ options, onSelect }: QuickResponsesProps) {
  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 px-4 pb-2">
      {options.map((option) => (
        <button
          key={option.label}
          onClick={() => onSelect(option.message)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            option.variant === "approve"
              ? "text-[#5a9a50] bg-[#5a9a50]/10 border border-[#5a9a50]/30 hover:bg-[#5a9a50]/20"
              : "text-[#a0a0a0] bg-[#242424] border border-[#303030] hover:bg-[#2a2a2a] hover:text-[#e0e0e0]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Generate quick response options based on permission denial context */
export function getQuickResponseOptions(
  toolName?: string,
  toolInput?: Record<string, unknown>
): QuickResponseOption[] {
  const command = toolInput?.command as string | undefined;
  const filePath = toolInput?.file_path as string | undefined;

  const options: QuickResponseOption[] = [
    { label: "Yes, proceed", message: "yes", variant: "approve" },
    { label: "Skip this step", message: "Skip this step and continue with the next task." },
  ];

  if (toolName === "Bash" && command) {
    if (command.includes("npm install")) {
      options.push({
        label: "Use yarn instead",
        message: `Use yarn instead: ${command.replace("npm install", "yarn add")}`,
      });
    }
    if (command.includes("npm run")) {
      options.push({
        label: "Use pnpm instead",
        message: `Use pnpm instead: ${command.replace("npm run", "pnpm")}`,
      });
    }
  }

  if (toolName === "Write" && filePath) {
    options.push({
      label: "Show diff first",
      message: `Before writing, show me the diff of changes you plan to make to ${filePath}.`,
    });
  }

  return options;
}
```

**Step 2: Add export to chat/index.ts**

Add to end of `src/components/chat/index.ts`:

```typescript
export { QuickResponses, getQuickResponseOptions } from "./QuickResponses";
```

**Step 3: Integrate into ChatPanel**

In `src/components/chat/ChatPanel.tsx`:

Add import (after line 16, the PermissionCard import):

```typescript
import { QuickResponses, getQuickResponseOptions } from "./QuickResponses";
```

After the PermissionCard closing `</div>` (after line 141), add before the ChatInput section:

```tsx
      {/* Quick responses (when waiting for permission) */}
      {isWaitingForPermission && (
        <QuickResponses
          options={getQuickResponseOptions(
            firstDenial?.tool_name,
            firstDenial?.tool_input
          )}
          onSelect={handleSend}
        />
      )}
```

**Step 4: Verify build**

```bash
npx tsc --noEmit && npm run lint
```

Expected: No errors.

**Step 5: Commit**

```bash
git add src/components/chat/QuickResponses.tsx src/components/chat/index.ts src/components/chat/ChatPanel.tsx
git commit -m "✨ Add QuickResponses component with context-aware buttons"
```

---

### Task 3: Add View Mode Toggle to AgentPanel

**Files:**
- Modify: `src/components/AgentPanel.tsx:1-131` (add toggle button, conditional rendering)
- Modify: `src/stores/agentStore.ts:652` (change default from "terminal" to "chat")

**Step 1: Update default view mode in store**

In `src/stores/agentStore.ts`, change the getAgentViewMode default (line 652) from:

```typescript
return get().agentViewModes.get(agentId) ?? "terminal";
```

to:

```typescript
return get().agentViewModes.get(agentId) ?? "chat";
```

**Step 2: Update AgentPanel with toggle and conditional rendering**

Replace the entire `src/components/AgentPanel.tsx` with:

```tsx
/**
 * AgentPanel - Agent view wrapper with header bar and view mode toggle.
 *
 * Displays an agent with a header showing:
 * - Status indicator (colored dot based on agent status)
 * - Agent name + status label
 * - View mode toggle (chat/terminal)
 * - Stop button (visible text button when running)
 * - Close button (removes from grid, keeps in sidebar)
 *
 * Uses v3 warm muted palette.
 */

import { useAgentStore } from "../stores/agentStore";
import { ChatPanel } from "./chat";
import { AgentTerminal } from "./AgentTerminal";
import { getStatusProps, getStatusText, getStatusLabel } from "../utils/agentStatus";
import type { AgentId } from "../types/agent";
import type { ViewMode } from "../stores/agentStore";

export interface AgentPanelProps {
  /** Agent ID to display */
  agentId: AgentId;
  /** Callback when close button is clicked */
  onClose?: () => void;
  /** Optional CSS class for container */
  className?: string;
}

/**
 * Agent view with header bar and chat/terminal toggle.
 */
export function AgentPanel({ agentId, onClose, className = "" }: AgentPanelProps) {
  const agent = useAgentStore((state) => state.agents.get(agentId));
  const stopAgent = useAgentStore((state) => state.stopAgent);
  const removeFromVisible = useAgentStore((state) => state.removeFromVisible);
  const viewMode = useAgentStore((state) => state.getAgentViewMode(agentId));
  const setViewMode = useAgentStore((state) => state.setAgentViewMode);

  if (!agent) {
    return (
      <div className={`flex flex-col h-full bg-[#161616] ${className}`}>
        <div className="flex items-center justify-between px-3 py-2 bg-[#1c1c1c] border-b border-[#303030]">
          <span className="text-[#606060] text-sm">Agent not found</span>
        </div>
        <div className="flex-1 flex items-center justify-center text-[#606060]">
          <p>Agent data unavailable</p>
        </div>
      </div>
    );
  }

  const statusProps = getStatusProps(agent.status);
  const statusText = getStatusText(agent.status);
  const statusLabel = getStatusLabel(agent.status);
  const isStoppable = statusText === "running" || statusText === "busy" || statusText === "starting" || statusText === "working";

  const handleStop = async () => {
    try {
      await stopAgent(agentId);
    } catch {
      // Error is already set in agentStore.lastError
    }
  };

  const handleClose = () => {
    removeFromVisible(agentId);
    onClose?.();
  };

  const handleToggleViewMode = () => {
    const next: ViewMode = viewMode === "chat" ? "terminal" : "chat";
    setViewMode(agentId, next);
  };

  return (
    <div className={`flex flex-col h-full bg-[#161616] ${className}`}>
      {/* Header bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#1c1c1c] border-b border-[#303030] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {/* Status indicator */}
          <div
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor: statusProps.color,
              boxShadow: statusProps.glow ? `0 0 6px ${statusProps.color}` : undefined,
              animation: statusProps.pulse ? "pulse 2s ease-in-out infinite" : undefined,
            }}
          />
          {/* Agent name */}
          <span className="text-[#e0e0e0] text-sm font-medium truncate">
            {agent.name}
          </span>
          {/* Status label */}
          <span
            className="text-[11px] shrink-0"
            style={{ color: statusProps.color }}
          >
            {statusLabel}
          </span>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* View mode toggle */}
          <button
            onClick={handleToggleViewMode}
            className="px-2 py-1 rounded text-xs text-[#a0a0a0] hover:bg-[#2a2a2a] hover:text-[#e0e0e0] transition-colors"
            title={viewMode === "chat" ? "Switch to terminal" : "Switch to chat"}
          >
            {viewMode === "chat" ? ">_" : "Chat"}
          </button>
          {/* Stop button - visible text button */}
          {isStoppable && (
            <button
              onClick={handleStop}
              className="px-2.5 py-1 rounded text-xs font-medium text-[#c06060] hover:bg-[#c06060]/10 transition-colors"
            >
              Stop
            </button>
          )}
          {/* Close button */}
          <button
            onClick={handleClose}
            className="p-1 rounded hover:bg-[#2a2a2a] text-[#606060] hover:text-[#a0a0a0] transition-colors"
            title="Remove from grid"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M4.28 3.22a.75.75 0 0 0-1.06 1.06L6.94 8l-3.72 3.72a.75.75 0 1 0 1.06 1.06L8 9.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L9.06 8l3.72-3.72a.75.75 0 0 0-1.06-1.06L8 6.94 4.28 3.22Z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Content - Chat or Terminal based on view mode */}
      <div className="flex-1 min-h-0">
        {viewMode === "chat" ? (
          <ChatPanel agentId={agentId} />
        ) : (
          <AgentTerminal agentId={agentId} />
        )}
      </div>
    </div>
  );
}

export default AgentPanel;
```

**Step 3: Verify build**

```bash
npx tsc --noEmit && npm run lint
```

Expected: No errors.

**Step 4: Commit**

```bash
git add src/components/AgentPanel.tsx src/stores/agentStore.ts
git commit -m "✨ Add chat/terminal view mode toggle to AgentPanel"
```

---

### Task 4: Re-export Chat Components from Main Index

**Files:**
- Modify: `src/components/index.ts` (add chat re-exports)

**Step 1: Add chat component re-exports**

Replace the entire `src/components/index.ts` with:

```typescript
/**
 * Component exports for the AgentForge frontend.
 */

export { AgentTerminal } from "./AgentTerminal";
export { AgentPanel } from "./AgentPanel";
export { AgentTerminalGrid } from "./AgentTerminalGrid";
export { OrchestratorPanel } from "./OrchestratorPanel";

// Chat components
export {
  ChatPanel,
  MessageList,
  MessageBubble,
  ToolUseCard,
  CodeBlock,
  ChatInput,
  InputRequestBanner,
  PermissionCard,
  QuickResponses,
} from "./chat";
```

**Step 2: Verify build**

```bash
npx tsc --noEmit && npm run lint
```

Expected: No errors.

**Step 3: Commit**

```bash
git add src/components/index.ts
git commit -m "♻️ Re-export chat components from main components index"
```

---

### Task 5: Update Migration Plan & Final Verification

**Files:**
- Modify: `MIGRATION_PLAN.md:684-732` (check off completed tasks)

**Step 1: Run full build verification**

```bash
npx tsc --noEmit && npm run lint && cargo clippy --manifest-path=src-tauri/Cargo.toml && cargo build --manifest-path=src-tauri/Cargo.toml
```

Expected: All pass with no errors.

**Step 2: Update MIGRATION_PLAN.md**

Mark the remaining Phase 2 tasks as completed:
- `[x]` QuickResponses component
- `[x]` Feature flag toggle (now: view mode toggle in AgentPanel header)
- `[x]` Install syntax highlighting (prismjs instead of react-syntax-highlighter)
- `[x]` Export chat components from main index

Update Phase 2 header from `IN PROGRESS (~85% Complete)` to `COMPLETED 2026-02-07`.

**Step 3: Commit**

```bash
git add MIGRATION_PLAN.md
git commit -m "📝 Mark Phase 2 as complete in migration plan"
```

---

## Task Dependency Graph

```
Task 1 (CodeBlock syntax highlighting) ──┐
Task 2 (QuickResponses component) ───────┼─→ Task 4 (re-exports) ─→ Task 5 (verify & update plan)
Task 3 (View mode toggle) ──────────────┘
```

Tasks 1, 2, and 3 are independent and can be done in any order (or in parallel).
Task 4 depends on Task 2 (QuickResponses must exist to export it).
Task 5 depends on all others.
