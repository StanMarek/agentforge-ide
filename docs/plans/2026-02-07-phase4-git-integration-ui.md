# Phase 4: Git Integration UI — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire the existing Rust git backend (status, diff, stage, unstage, commit) and worktree commands into a live Git panel in the V3 right sidebar, with file status display, diff viewing, staging actions, commit flow, and worktree management.

**Architecture:** A new `gitStore.ts` Zustand store wraps the five existing Tauri git commands (`git_status`, `git_diff`, `git_stage`, `git_unstage`, `git_commit`) and three worktree commands (`list_worktrees`, `create_worktree`, `remove_worktree`). The V3 `RightSidebar` is replaced with a `GitPanel` component tree that shows file changes grouped by staged/unstaged/untracked, an inline diff viewer, a commit form, and a worktree manager. A `useGitPolling` hook auto-refreshes status on an interval. No backend Rust changes are needed — all commands already exist.

**Tech Stack:** React 19, TypeScript, Zustand 5, Tailwind CSS 4 (with CSS variables), Tauri `invoke()` API, existing Rust git/worktree commands.

---

## Scope

### In Scope (this plan)
- `GitPanel` — tabbed container (Changes / History / Worktrees)
- `GitStatusHeader` — branch name, change count, refresh button
- `ChangesTab` — staged/unstaged/untracked file sections with stage/unstage/discard actions
- `FileItem` — individual file with status badge, path, diff stats, action buttons
- `DiffViewer` — inline unified diff display with syntax coloring for additions/deletions
- `CommitForm` — commit message textarea + Commit/Amend buttons
- `WorktreeTab` — list worktrees, create new, remove, show assigned agent
- `gitStore.ts` — Zustand store wrapping all Tauri git + worktree commands
- `useGitPolling` hook — auto-refresh git status every 5 seconds
- `git.ts` types — TypeScript types mirroring Rust `GitStatus`, `WorktreeInfo`
- Wire into V3 `RightSidebar`

### Out of Scope (deferred)
- Commit history timeline (requires new Rust `git log` command)
- Branch management UI (create/switch/delete branches)
- Conflict resolution UI
- Stash management
- Split/side-by-side diff view
- Per-agent worktree git status (requires cross-referencing agent working dirs)

---

## Task 1: Git TypeScript Types

**Files:**
- Create: `src/types/git.ts`
- Modify: `src/types/index.ts`

**Step 1: Create git type definitions**

```typescript
// src/types/git.ts
/**
 * TypeScript types for git operations.
 *
 * Mirrors Rust structs from src-tauri/src/commands/git_commands.rs
 * and src-tauri/src/commands/workspace_commands.rs
 */

/** Git repository status — mirrors Rust GitStatus */
export interface GitStatus {
  branch: string | null;
  is_clean: boolean;
  staged: string[];
  unstaged: string[];
  untracked: string[];
}

/** Worktree information — mirrors Rust WorktreeInfo */
export interface WorktreeInfo {
  path: string;
  branch: string;
  is_main: boolean;
}

/** File change status derived from porcelain output */
export type FileStatus = "added" | "modified" | "deleted" | "renamed" | "untracked";

/** Which section a file belongs to */
export type FileSection = "staged" | "unstaged" | "untracked";

/** A file entry for display in the changes list */
export interface FileEntry {
  path: string;
  status: FileStatus;
  section: FileSection;
}
```

**Step 2: Export from barrel file**

Add to `src/types/index.ts`:
```typescript
export type {
  GitStatus,
  WorktreeInfo,
  FileStatus,
  FileSection,
  FileEntry,
} from "./git";
```

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add git TypeScript types
```

---

## Task 2: Git Zustand Store

**Files:**
- Create: `src/stores/gitStore.ts`

**Step 1: Create the git store**

```typescript
// src/stores/gitStore.ts
/**
 * Zustand store for git state management.
 *
 * Wraps existing Tauri git commands (git_status, git_diff, git_stage,
 * git_unstage, git_commit) and worktree commands.
 * @see src-tauri/src/commands/git_commands.rs
 * @see src-tauri/src/commands/workspace_commands.rs
 */

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { GitStatus, WorktreeInfo } from "../types/git";

/** Active tab in the git panel */
export type GitTab = "changes" | "worktrees";

/** Git store state */
interface GitState {
  /** Current repository path (set when workspace is opened) */
  repoPath: string | null;
  /** Latest git status */
  status: GitStatus | null;
  /** Whether status is currently loading */
  loading: boolean;
  /** Last error from any git operation */
  lastError: string | null;
  /** Diff content keyed by file path */
  diffs: Map<string, string>;
  /** Currently selected file for diff viewing */
  selectedFile: string | null;
  /** Whether a diff is loading */
  diffLoading: boolean;
  /** List of worktrees */
  worktrees: WorktreeInfo[];
  /** Active tab */
  activeTab: GitTab;
}

/** Git store actions */
interface GitActions {
  /** Set the repository path */
  setRepoPath: (path: string) => void;
  /** Fetch git status */
  refreshStatus: () => Promise<void>;
  /** Fetch diff for a file (or whole repo if null) */
  fetchDiff: (filePath: string) => Promise<void>;
  /** Stage a file */
  stageFile: (filePath: string) => Promise<void>;
  /** Unstage a file */
  unstageFile: (filePath: string) => Promise<void>;
  /** Stage all unstaged + untracked files */
  stageAll: () => Promise<void>;
  /** Unstage all staged files */
  unstageAll: () => Promise<void>;
  /** Create a commit */
  commit: (message: string) => Promise<string>;
  /** Select a file for diff viewing */
  selectFile: (filePath: string | null) => void;
  /** Clear error */
  clearError: () => void;
  /** Fetch worktrees */
  refreshWorktrees: () => Promise<void>;
  /** Create a worktree */
  createWorktree: (branch: string, path: string) => Promise<WorktreeInfo>;
  /** Remove a worktree */
  removeWorktree: (path: string) => Promise<void>;
  /** Set active tab */
  setActiveTab: (tab: GitTab) => void;
}

type GitStore = GitState & GitActions;

export const useGitStore = create<GitStore>((set, get) => ({
  // Initial state
  repoPath: null,
  status: null,
  loading: false,
  lastError: null,
  diffs: new Map(),
  selectedFile: null,
  diffLoading: false,
  worktrees: [],
  activeTab: "changes",

  setRepoPath: (path) => {
    set({ repoPath: path, status: null, diffs: new Map(), selectedFile: null });
  },

  refreshStatus: async () => {
    const { repoPath } = get();
    if (!repoPath) return;

    set({ loading: true, lastError: null });
    try {
      const status = await invoke<GitStatus>("git_status", { path: repoPath });
      set({ status, loading: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg, loading: false });
    }
  },

  fetchDiff: async (filePath) => {
    const { repoPath } = get();
    if (!repoPath) return;

    set({ diffLoading: true, selectedFile: filePath });
    try {
      const diff = await invoke<string>("git_diff", {
        path: repoPath,
        filePath,
      });
      set((state) => {
        const newDiffs = new Map(state.diffs);
        newDiffs.set(filePath, diff);
        return { diffs: newDiffs, diffLoading: false };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg, diffLoading: false });
    }
  },

  stageFile: async (filePath) => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      await invoke("git_stage", { path: repoPath, filePath });
      await get().refreshStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
    }
  },

  unstageFile: async (filePath) => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      await invoke("git_unstage", { path: repoPath, filePath });
      await get().refreshStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
    }
  },

  stageAll: async () => {
    const { repoPath, status } = get();
    if (!repoPath || !status) return;

    try {
      const files = [...status.unstaged, ...status.untracked];
      for (const file of files) {
        await invoke("git_stage", { path: repoPath, filePath: file });
      }
      await get().refreshStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
    }
  },

  unstageAll: async () => {
    const { repoPath, status } = get();
    if (!repoPath || !status) return;

    try {
      for (const file of status.staged) {
        await invoke("git_unstage", { path: repoPath, filePath: file });
      }
      await get().refreshStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
    }
  },

  commit: async (message) => {
    const { repoPath } = get();
    if (!repoPath) throw new Error("No repository path set");

    try {
      const hash = await invoke<string>("git_commit", {
        path: repoPath,
        message,
      });
      await get().refreshStatus();
      return hash;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
      throw err;
    }
  },

  selectFile: (filePath) => {
    set({ selectedFile: filePath });
    if (filePath) {
      get().fetchDiff(filePath);
    }
  },

  clearError: () => set({ lastError: null }),

  refreshWorktrees: async () => {
    const { repoPath } = get();
    if (!repoPath) return;

    try {
      const worktrees = await invoke<WorktreeInfo[]>("list_worktrees", {
        repoPath,
      });
      set({ worktrees });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
    }
  },

  createWorktree: async (branch, path) => {
    const { repoPath } = get();
    if (!repoPath) throw new Error("No repository path set");

    try {
      const info = await invoke<WorktreeInfo>("create_worktree", {
        repoPath,
        branch,
        path,
      });
      await get().refreshWorktrees();
      return info;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
      throw err;
    }
  },

  removeWorktree: async (path) => {
    const { repoPath } = get();
    if (!repoPath) throw new Error("No repository path set");

    try {
      await invoke("remove_worktree", { repoPath, path });
      await get().refreshWorktrees();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ lastError: msg });
      throw err;
    }
  },

  setActiveTab: (tab) => set({ activeTab: tab }),
}));
```

**Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```
feat: add git Zustand store
```

---

## Task 3: useGitPolling Hook

**Files:**
- Create: `src/hooks/useGitPolling.ts`
- Modify: `src/hooks/index.ts`

**Step 1: Create the polling hook**

```typescript
// src/hooks/useGitPolling.ts
/**
 * Hook that auto-refreshes git status on an interval.
 *
 * Polls every `intervalMs` milliseconds (default 5000).
 * Only polls when a repoPath is set in the git store.
 */

import { useEffect, useRef } from "react";
import { useGitStore } from "../stores/gitStore";

const DEFAULT_INTERVAL_MS = 5000;

export function useGitPolling(intervalMs: number = DEFAULT_INTERVAL_MS) {
  const repoPath = useGitStore((s) => s.repoPath);
  const refreshStatus = useGitStore((s) => s.refreshStatus);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!repoPath) return;

    // Initial fetch
    refreshStatus();

    // Set up polling
    intervalRef.current = setInterval(() => {
      refreshStatus();
    }, intervalMs);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [repoPath, intervalMs, refreshStatus]);
}
```

**Step 2: Export from barrel file**

Add to `src/hooks/index.ts`:
```typescript
export { useGitPolling } from "./useGitPolling";
```

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add useGitPolling hook
```

---

## Task 4: Git Utility Functions

**Files:**
- Create: `src/utils/gitHelpers.ts`
- Modify: `src/utils/index.ts`

**Step 1: Create git helper utilities**

```typescript
// src/utils/gitHelpers.ts
/**
 * Utility functions for git status display.
 *
 * Provides color mappings, status labels, and diff parsing helpers
 * matching the Tokyo Night warm muted theme.
 */

import type { FileStatus } from "../types/git";

/** Display properties for a file status */
export interface FileStatusStyle {
  letter: string;
  color: string;
  bgColor: string;
  label: string;
}

/** Map of file status to display properties */
export const FILE_STATUS_STYLES: Record<FileStatus, FileStatusStyle> = {
  added: {
    letter: "A",
    color: "var(--color-success)",
    bgColor: "var(--color-success-muted)",
    label: "Added",
  },
  modified: {
    letter: "M",
    color: "var(--color-warning)",
    bgColor: "var(--color-warning-muted)",
    label: "Modified",
  },
  deleted: {
    letter: "D",
    color: "var(--color-error)",
    bgColor: "var(--color-error-muted)",
    label: "Deleted",
  },
  renamed: {
    letter: "R",
    color: "var(--color-purple)",
    bgColor: "var(--color-purple-muted)",
    label: "Renamed",
  },
  untracked: {
    letter: "?",
    color: "var(--color-info)",
    bgColor: "var(--color-info-muted)",
    label: "Untracked",
  },
};

/**
 * Infer file status from the file path and its section.
 *
 * The Rust backend returns plain file paths in staged/unstaged/untracked arrays.
 * We infer the status from which array the file came from + path patterns.
 */
export function inferFileStatus(
  filePath: string,
  section: "staged" | "unstaged" | "untracked"
): FileStatus {
  if (section === "untracked") return "untracked";
  // The porcelain parser puts deleted files as "D filename"
  // but our Rust GitManager strips the status prefix and just returns filenames.
  // Default to "modified" for staged/unstaged since that's the most common case.
  return "modified";
}

/** Extract just the filename from a path */
export function getFileName(filePath: string): string {
  const parts = filePath.split("/");
  return parts[parts.length - 1];
}

/** Extract the directory from a path (everything before the filename) */
export function getFileDir(filePath: string): string {
  const lastSlash = filePath.lastIndexOf("/");
  if (lastSlash === -1) return "";
  return filePath.substring(0, lastSlash + 1);
}

/** Parsed diff line */
export interface DiffLine {
  type: "addition" | "deletion" | "context" | "hunk" | "header";
  content: string;
  oldLineNum: number | null;
  newLineNum: number | null;
}

/**
 * Parse a unified diff string into structured lines.
 */
export function parseDiff(diffText: string): DiffLine[] {
  const lines = diffText.split("\n");
  const result: DiffLine[] = [];
  let oldLine = 0;
  let newLine = 0;

  for (const line of lines) {
    if (line.startsWith("@@")) {
      // Parse hunk header: @@ -oldStart,oldCount +newStart,newCount @@
      const match = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (match) {
        oldLine = parseInt(match[1], 10);
        newLine = parseInt(match[2], 10);
      }
      result.push({ type: "hunk", content: line, oldLineNum: null, newLineNum: null });
    } else if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("diff ") || line.startsWith("index ")) {
      result.push({ type: "header", content: line, oldLineNum: null, newLineNum: null });
    } else if (line.startsWith("+")) {
      result.push({ type: "addition", content: line.slice(1), oldLineNum: null, newLineNum: newLine });
      newLine++;
    } else if (line.startsWith("-")) {
      result.push({ type: "deletion", content: line.slice(1), oldLineNum: oldLine, newLineNum: null });
      oldLine++;
    } else {
      // Context line (starts with space or is empty)
      const content = line.startsWith(" ") ? line.slice(1) : line;
      if (line.length > 0 || result.length > 0) {
        result.push({ type: "context", content, oldLineNum: oldLine, newLineNum: newLine });
        oldLine++;
        newLine++;
      }
    }
  }

  return result;
}
```

**Step 2: Export from barrel file**

Add to `src/utils/index.ts`:
```typescript
export {
  FILE_STATUS_STYLES,
  inferFileStatus,
  getFileName,
  getFileDir,
  parseDiff,
} from "./gitHelpers";
export type { FileStatusStyle, DiffLine } from "./gitHelpers";
```

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add git helper utilities
```

---

## Task 5: FileStatusBadge Component

**Files:**
- Create: `src/components/git/FileStatusBadge.tsx`
- Create: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/FileStatusBadge.tsx
/**
 * FileStatusBadge — Small colored badge showing a file's git status letter.
 *
 * Displays A/M/D/R/? with matching color from the Tokyo Night theme.
 */

import type { FileStatus } from "../../types/git";
import { FILE_STATUS_STYLES } from "../../utils/gitHelpers";

interface FileStatusBadgeProps {
  status: FileStatus;
}

export function FileStatusBadge({ status }: FileStatusBadgeProps) {
  const style = FILE_STATUS_STYLES[status];

  return (
    <span
      className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-[3px] text-[10px] font-bold leading-none flex-shrink-0"
      style={{ color: style.color, backgroundColor: style.bgColor }}
    >
      {style.letter}
    </span>
  );
}
```

**Step 2: Create barrel file**

```typescript
// src/components/git/index.ts
export { FileStatusBadge } from "./FileStatusBadge";
```

**Step 3: Add to main barrel file**

Add to `src/components/index.ts`:
```typescript
// Git components
export { FileStatusBadge } from "./git";
```

**Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 5: Commit**

```
feat: add FileStatusBadge component
```

---

## Task 6: FileItem Component

**Files:**
- Create: `src/components/git/FileItem.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/FileItem.tsx
/**
 * FileItem — A single file row in the changes list.
 *
 * Shows status badge, file path, and action buttons (stage/unstage/discard)
 * that appear on hover. Clicking the file opens the diff viewer.
 */

import type { FileStatus, FileSection } from "../../types/git";
import { getFileName, getFileDir } from "../../utils/gitHelpers";
import { FileStatusBadge } from "./FileStatusBadge";

interface FileItemProps {
  filePath: string;
  status: FileStatus;
  section: FileSection;
  isSelected: boolean;
  onSelect: (filePath: string) => void;
  onStage?: (filePath: string) => void;
  onUnstage?: (filePath: string) => void;
}

export function FileItem({
  filePath,
  status,
  section,
  isSelected,
  onSelect,
  onStage,
  onUnstage,
}: FileItemProps) {
  return (
    <div
      className={`group flex items-center gap-2 px-3 py-1 cursor-pointer hover:bg-[var(--bg-hover)] ${
        isSelected ? "bg-[var(--bg-hover)] border-l-2 border-[var(--accent-primary)]" : "border-l-2 border-transparent"
      }`}
      onClick={() => onSelect(filePath)}
    >
      <FileStatusBadge status={status} />

      <div className="flex-1 min-w-0 flex items-baseline gap-1">
        <span className="text-[12px] text-[var(--text-primary)] truncate">
          {getFileName(filePath)}
        </span>
        <span className="text-[10px] text-[var(--text-muted)] truncate">
          {getFileDir(filePath)}
        </span>
      </div>

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {section === "staged" && onUnstage && (
          <button
            className="w-[20px] h-[20px] flex items-center justify-center rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--color-warning)] hover:bg-[var(--bg-tertiary)]"
            onClick={(e) => { e.stopPropagation(); onUnstage(filePath); }}
            title="Unstage"
          >
            −
          </button>
        )}
        {(section === "unstaged" || section === "untracked") && onStage && (
          <button
            className="w-[20px] h-[20px] flex items-center justify-center rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--color-success)] hover:bg-[var(--bg-tertiary)]"
            onClick={(e) => { e.stopPropagation(); onStage(filePath); }}
            title="Stage"
          >
            +
          </button>
        )}
      </div>
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `FileItem` to `src/components/git/index.ts`.

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add FileItem component
```

---

## Task 7: ChangeSection Component

**Files:**
- Create: `src/components/git/ChangeSection.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/ChangeSection.tsx
/**
 * ChangeSection — Collapsible group of files (Staged / Changes / Untracked).
 *
 * Shows a colored header with file count and a bulk action button.
 * Files are listed below when expanded.
 */

import { useState } from "react";
import type { FileSection } from "../../types/git";
import { FileItem } from "./FileItem";
import { inferFileStatus } from "../../utils/gitHelpers";

interface ChangeSectionProps {
  section: FileSection;
  files: string[];
  selectedFile: string | null;
  onSelectFile: (filePath: string) => void;
  onStage?: (filePath: string) => void;
  onUnstage?: (filePath: string) => void;
  onBulkAction?: () => void;
  bulkActionLabel?: string;
}

const SECTION_CONFIG: Record<FileSection, { label: string; color: string }> = {
  staged: { label: "Staged Changes", color: "var(--color-success)" },
  unstaged: { label: "Changes", color: "var(--color-warning)" },
  untracked: { label: "Untracked", color: "var(--color-info)" },
};

export function ChangeSection({
  section,
  files,
  selectedFile,
  onSelectFile,
  onStage,
  onUnstage,
  onBulkAction,
  bulkActionLabel,
}: ChangeSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const config = SECTION_CONFIG[section];

  if (files.length === 0) return null;

  return (
    <div className="mb-1">
      <div
        className="group flex items-center justify-between px-3 py-1.5 cursor-pointer hover:bg-[var(--bg-hover)]"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-[var(--text-muted)]">
            {collapsed ? "▶" : "▼"}
          </span>
          <span className="text-[11px] font-medium" style={{ color: config.color }}>
            {config.label}
          </span>
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-full"
            style={{ color: config.color, backgroundColor: `color-mix(in srgb, ${config.color} 15%, transparent)` }}
          >
            {files.length}
          </span>
        </div>

        {onBulkAction && bulkActionLabel && (
          <button
            className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={(e) => { e.stopPropagation(); onBulkAction(); }}
          >
            {bulkActionLabel}
          </button>
        )}
      </div>

      {!collapsed && (
        <div>
          {files.map((filePath) => (
            <FileItem
              key={filePath}
              filePath={filePath}
              status={inferFileStatus(filePath, section)}
              section={section}
              isSelected={selectedFile === filePath}
              onSelect={onSelectFile}
              onStage={onStage}
              onUnstage={onUnstage}
            />
          ))}
        </div>
      )}
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `ChangeSection` to `src/components/git/index.ts`.

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add ChangeSection component
```

---

## Task 8: DiffViewer Component

**Files:**
- Create: `src/components/git/DiffViewer.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/DiffViewer.tsx
/**
 * DiffViewer — Inline unified diff display.
 *
 * Parses unified diff text and renders with line numbers, color-coded
 * additions/deletions, and hunk headers. Uses the Tokyo Night theme colors.
 */

import { useMemo } from "react";
import { parseDiff, getFileName } from "../../utils/gitHelpers";
import { useGitStore } from "../../stores/gitStore";

interface DiffViewerProps {
  filePath: string;
}

export function DiffViewer({ filePath }: DiffViewerProps) {
  const diffs = useGitStore((s) => s.diffs);
  const diffLoading = useGitStore((s) => s.diffLoading);
  const diffText = diffs.get(filePath);

  const lines = useMemo(() => {
    if (!diffText) return [];
    return parseDiff(diffText);
  }, [diffText]);

  if (diffLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-[11px] text-[var(--text-muted)]">
        Loading diff...
      </div>
    );
  }

  if (!diffText) {
    return (
      <div className="flex items-center justify-center py-8 text-[11px] text-[var(--text-muted)]">
        Select a file to view diff
      </div>
    );
  }

  if (lines.length === 0 || diffText.trim() === "") {
    return (
      <div className="flex items-center justify-center py-8 text-[11px] text-[var(--text-muted)]">
        No changes to display
      </div>
    );
  }

  return (
    <div className="border-t border-[var(--border-color)]">
      {/* Diff header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
        <span className="text-[11px] text-[var(--text-secondary)] font-medium truncate">
          {getFileName(filePath)}
        </span>
      </div>

      {/* Diff body */}
      <div className="overflow-x-auto overflow-y-auto max-h-[300px] font-mono text-[11px] leading-[18px]">
        {lines.map((line, idx) => {
          if (line.type === "header") return null;

          const bgClass =
            line.type === "addition"
              ? "bg-[rgba(90,154,80,0.1)]"
              : line.type === "deletion"
                ? "bg-[rgba(192,96,96,0.1)]"
                : line.type === "hunk"
                  ? "bg-[rgba(80,144,192,0.08)]"
                  : "";

          const textColor =
            line.type === "addition"
              ? "text-[var(--color-success)]"
              : line.type === "deletion"
                ? "text-[var(--color-error)]"
                : line.type === "hunk"
                  ? "text-[var(--color-info)]"
                  : "text-[var(--text-secondary)]";

          const prefix =
            line.type === "addition"
              ? "+"
              : line.type === "deletion"
                ? "-"
                : line.type === "hunk"
                  ? ""
                  : " ";

          return (
            <div key={idx} className={`flex ${bgClass} min-w-max`}>
              {/* Line numbers */}
              <div className="flex-shrink-0 w-[40px] text-right pr-2 text-[var(--text-muted)] select-none border-r border-[var(--border-subtle)]">
                {line.oldLineNum ?? ""}
              </div>
              <div className="flex-shrink-0 w-[40px] text-right pr-2 text-[var(--text-muted)] select-none border-r border-[var(--border-subtle)]">
                {line.newLineNum ?? ""}
              </div>
              {/* Content */}
              <div className={`flex-1 px-2 whitespace-pre ${textColor}`}>
                {line.type === "hunk" ? line.content : `${prefix}${line.content}`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `DiffViewer` to `src/components/git/index.ts`.

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add DiffViewer component
```

---

## Task 9: CommitForm Component

**Files:**
- Create: `src/components/git/CommitForm.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/CommitForm.tsx
/**
 * CommitForm — Commit message input with Commit button.
 *
 * Fixed at the bottom of the git panel. Disabled when no staged files exist.
 */

import { useState } from "react";
import { useGitStore } from "../../stores/gitStore";

export function CommitForm() {
  const [message, setMessage] = useState("");
  const [isCommitting, setIsCommitting] = useState(false);
  const status = useGitStore((s) => s.status);
  const commit = useGitStore((s) => s.commit);
  const lastError = useGitStore((s) => s.lastError);

  const hasStagedFiles = (status?.staged.length ?? 0) > 0;
  const canCommit = hasStagedFiles && message.trim().length > 0 && !isCommitting;

  const handleCommit = async () => {
    if (!canCommit) return;
    setIsCommitting(true);
    try {
      await commit(message.trim());
      setMessage("");
    } catch {
      // Error is stored in gitStore.lastError
    } finally {
      setIsCommitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canCommit) {
      e.preventDefault();
      handleCommit();
    }
  };

  return (
    <div className="border-t border-[var(--border-color)] p-3 bg-[var(--bg-secondary)]">
      {lastError && (
        <div className="mb-2 px-2 py-1 rounded bg-[var(--color-error-muted)] text-[10px] text-[var(--color-error)]">
          {lastError}
        </div>
      )}

      <textarea
        className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[5px] px-2.5 py-2 text-[12px] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)]"
        rows={2}
        placeholder="Commit message..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={!hasStagedFiles}
      />
      <div className="mt-2 flex gap-2">
        <button
          className={`flex-1 px-3 py-1.5 rounded-[5px] text-[11px] font-medium transition-colors ${
            canCommit
              ? "bg-[var(--color-success)] text-[var(--bg-primary)] hover:brightness-110"
              : "bg-[var(--bg-tertiary)] text-[var(--text-muted)] cursor-not-allowed"
          }`}
          disabled={!canCommit}
          onClick={handleCommit}
        >
          {isCommitting
            ? "Committing..."
            : `Commit${hasStagedFiles ? ` (${status!.staged.length} file${status!.staged.length > 1 ? "s" : ""})` : ""}`}
        </button>
      </div>
      {hasStagedFiles && (
        <div className="mt-1 text-[10px] text-[var(--text-muted)] text-center">
          ⌘+Enter to commit
        </div>
      )}
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `CommitForm` to `src/components/git/index.ts`.

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add CommitForm component
```

---

## Task 10: ChangesTab Component

**Files:**
- Create: `src/components/git/ChangesTab.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

This is the main tab composing ChangeSection + DiffViewer.

```typescript
// src/components/git/ChangesTab.tsx
/**
 * ChangesTab — Main changes view with staged/unstaged/untracked sections and diff viewer.
 *
 * Composes ChangeSection components for each file group and shows an inline
 * DiffViewer for the selected file.
 */

import { useGitStore } from "../../stores/gitStore";
import { ChangeSection } from "./ChangeSection";
import { DiffViewer } from "./DiffViewer";

export function ChangesTab() {
  const status = useGitStore((s) => s.status);
  const selectedFile = useGitStore((s) => s.selectedFile);
  const selectFile = useGitStore((s) => s.selectFile);
  const stageFile = useGitStore((s) => s.stageFile);
  const unstageFile = useGitStore((s) => s.unstageFile);
  const stageAll = useGitStore((s) => s.stageAll);
  const unstageAll = useGitStore((s) => s.unstageAll);

  if (!status) {
    return (
      <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
        Loading status...
      </div>
    );
  }

  if (status.is_clean) {
    return (
      <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
        Working tree clean
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* File list */}
      <div className="flex-1 overflow-y-auto">
        <ChangeSection
          section="staged"
          files={status.staged}
          selectedFile={selectedFile}
          onSelectFile={selectFile}
          onUnstage={unstageFile}
          onBulkAction={unstageAll}
          bulkActionLabel="Unstage All"
        />
        <ChangeSection
          section="unstaged"
          files={status.unstaged}
          selectedFile={selectedFile}
          onSelectFile={selectFile}
          onStage={stageFile}
          onBulkAction={stageAll}
          bulkActionLabel="Stage All"
        />
        <ChangeSection
          section="untracked"
          files={status.untracked}
          selectedFile={selectedFile}
          onSelectFile={selectFile}
          onStage={stageFile}
        />
      </div>

      {/* Diff viewer (shown when a file is selected) */}
      {selectedFile && <DiffViewer filePath={selectedFile} />}
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `ChangesTab` to `src/components/git/index.ts`.

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add ChangesTab component
```

---

## Task 11: WorktreeTab Component

**Files:**
- Create: `src/components/git/WorktreeTab.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/WorktreeTab.tsx
/**
 * WorktreeTab — Lists worktrees with create/remove actions.
 *
 * Shows each worktree's branch, path, and main status.
 * Provides a form to create new worktrees.
 */

import { useState, useEffect } from "react";
import { useGitStore } from "../../stores/gitStore";

export function WorktreeTab() {
  const worktrees = useGitStore((s) => s.worktrees);
  const refreshWorktrees = useGitStore((s) => s.refreshWorktrees);
  const createWorktree = useGitStore((s) => s.createWorktree);
  const removeWorktree = useGitStore((s) => s.removeWorktree);
  const repoPath = useGitStore((s) => s.repoPath);

  const [showForm, setShowForm] = useState(false);
  const [branch, setBranch] = useState("");
  const [path, setPath] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (repoPath) {
      refreshWorktrees();
    }
  }, [repoPath, refreshWorktrees]);

  const handleCreate = async () => {
    if (!branch.trim() || !path.trim()) return;
    setCreating(true);
    try {
      await createWorktree(branch.trim(), path.trim());
      setBranch("");
      setPath("");
      setShowForm(false);
    } catch {
      // Error stored in gitStore.lastError
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      {worktrees.length === 0 ? (
        <div className="px-3 py-6 text-center text-[12px] text-[var(--text-muted)]">
          No worktrees found
        </div>
      ) : (
        <div className="py-1">
          {worktrees.map((wt) => (
            <div
              key={wt.path}
              className="group flex items-center justify-between px-3 py-2 hover:bg-[var(--bg-hover)]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="var(--color-purple)">
                    <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"/>
                  </svg>
                  <span className="text-[12px] text-[var(--text-primary)] truncate">
                    {wt.branch}
                  </span>
                  {wt.is_main && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-[var(--color-info-muted)] text-[var(--color-info)]">
                      main
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                  {wt.path}
                </div>
              </div>

              {!wt.is_main && (
                <button
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--color-error)] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                  onClick={() => removeWorktree(wt.path)}
                  title="Remove worktree"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create worktree form */}
      <div className="border-t border-[var(--border-color)] p-3">
        {showForm ? (
          <div className="space-y-2">
            <input
              className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[5px] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)]"
              placeholder="Branch name..."
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
            />
            <input
              className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[5px] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)]"
              placeholder="Worktree path..."
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                className="flex-1 px-3 py-1.5 rounded-[5px] text-[11px] font-medium bg-[var(--accent-primary)] text-white hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleCreate}
                disabled={creating || !branch.trim() || !path.trim()}
              >
                {creating ? "Creating..." : "Create"}
              </button>
              <button
                className="px-3 py-1.5 rounded-[5px] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-[var(--bg-tertiary)]"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            className="w-full px-3 py-1.5 rounded-[5px] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)]"
            onClick={() => setShowForm(true)}
          >
            + New Worktree
          </button>
        )}
      </div>
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `WorktreeTab` to `src/components/git/index.ts`.

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add WorktreeTab component
```

---

## Task 12: GitPanel Container Component

**Files:**
- Create: `src/components/git/GitPanel.tsx`
- Modify: `src/components/git/index.ts`

**Step 1: Create the component**

```typescript
// src/components/git/GitPanel.tsx
/**
 * GitPanel — Main git sidebar container with tabs and header.
 *
 * Provides the tabbed navigation (Changes / Worktrees), branch header,
 * and renders the active tab content. CommitForm is pinned at the bottom
 * when the Changes tab is active.
 */

import { useGitStore } from "../../stores/gitStore";
import type { GitTab } from "../../stores/gitStore";
import { ChangesTab } from "./ChangesTab";
import { CommitForm } from "./CommitForm";
import { WorktreeTab } from "./WorktreeTab";

export function GitPanel() {
  const status = useGitStore((s) => s.status);
  const loading = useGitStore((s) => s.loading);
  const activeTab = useGitStore((s) => s.activeTab);
  const setActiveTab = useGitStore((s) => s.setActiveTab);
  const refreshStatus = useGitStore((s) => s.refreshStatus);

  const totalChanges =
    (status?.staged.length ?? 0) +
    (status?.unstaged.length ?? 0) +
    (status?.untracked.length ?? 0);

  const tabs: { key: GitTab; label: string; count?: number }[] = [
    { key: "changes", label: "Changes", count: totalChanges },
    { key: "worktrees", label: "Worktrees" },
  ];

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="text-[12px] font-medium text-[var(--text-secondary)]">
          Source Control
        </div>
        <button
          className="w-[24px] h-[24px] flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          onClick={() => refreshStatus()}
          title="Refresh"
        >
          <svg className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 3a5 5 0 014.546 2.914.5.5 0 01-.908.418A4 4 0 108 12a4 4 0 003.638-2.332.5.5 0 01.908.418A5 5 0 118 3z"/>
            <path d="M12 1.5a.5.5 0 01.5.5v3a.5.5 0 01-.5.5H9a.5.5 0 010-1h2.5V2a.5.5 0 01.5-.5z"/>
          </svg>
        </button>
      </div>

      {/* Branch info */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-color)]">
        <div className="flex items-center gap-1.5">
          <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="var(--color-purple)">
            <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"/>
          </svg>
          <span className="text-[11px] text-[var(--text-primary)] truncate">
            {status?.branch ?? "—"}
          </span>
        </div>
        <span className="text-[10px] text-[var(--text-muted)]">
          {totalChanges} change{totalChanges !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-color)]">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] transition-colors ${
              activeTab === tab.key
                ? "text-[var(--accent-primary)] border-b-2 border-[var(--accent-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span
                className={`text-[9px] px-1 py-0.5 rounded-full ${
                  activeTab === tab.key
                    ? "bg-[var(--accent-primary-muted)] text-[var(--accent-primary)]"
                    : "bg-[var(--bg-tertiary)] text-[var(--text-muted)]"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeTab === "changes" && <ChangesTab />}
        {activeTab === "worktrees" && <WorktreeTab />}
      </div>

      {/* Commit form (only on changes tab) */}
      {activeTab === "changes" && <CommitForm />}
    </div>
  );
}
```

**Step 2: Export from barrel**

Add `GitPanel` to `src/components/git/index.ts`.

Update `src/components/index.ts` to export all git components:
```typescript
// Git components
export {
  FileStatusBadge,
  FileItem,
  ChangeSection,
  DiffViewer,
  CommitForm,
  ChangesTab,
  WorktreeTab,
  GitPanel,
} from "./git";
```

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```
feat: add GitPanel container component
```

---

## Task 13: Wire GitPanel into V3 RightSidebar

**Files:**
- Modify: `src/components/v3/RightSidebar.tsx`
- Modify: `src/components/v3/V3Shell.tsx` (if needed to pass repoPath)

**Step 1: Replace RightSidebar placeholder with GitPanel**

Replace the entire content of `src/components/v3/RightSidebar.tsx`:

```typescript
// src/components/v3/RightSidebar.tsx
/**
 * RightSidebar — Git panel sidebar in the V3 layout.
 *
 * Wraps the GitPanel component and initializes the git store
 * with the current repository path.
 */

import { useEffect } from "react";
import { GitPanel } from "../git/GitPanel";
import { useGitStore } from "../../stores/gitStore";

export function RightSidebar() {
  const setRepoPath = useGitStore((s) => s.setRepoPath);

  useEffect(() => {
    // Set the repo path to the current working directory.
    // In production this would come from workspace state;
    // for now we use the app's CWD which Tauri resolves.
    // TODO: Wire to active workspace from AppState when workspace selector is built
    setRepoPath(".");
  }, [setRepoPath]);

  return (
    <aside className="w-[300px] flex flex-col border-l border-[var(--border-color)]">
      <GitPanel />
    </aside>
  );
}

export default RightSidebar;
```

**Step 2: Add useGitPolling to V3Shell**

Modify `src/components/v3/V3Shell.tsx` to add the polling hook:

```typescript
import { TitleBar } from "./TitleBar";
import { LeftSidebar } from "./LeftSidebar";
import { MainChat } from "./MainChat";
import { RightSidebar } from "./RightSidebar";
import { useGitPolling } from "../../hooks/useGitPolling";

export function V3Shell() {
  useGitPolling();

  return (
    <div className="h-screen w-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <MainChat />
        <RightSidebar />
      </div>
    </div>
  );
}

export default V3Shell;
```

**Step 3: Verify**

Run: `npx tsc --noEmit`
Run: `npm run lint`
Expected: Both pass

**Step 4: Commit**

```
feat: wire GitPanel into V3 RightSidebar
```

---

## Task 14: Full Build Verification

**Step 1: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: 0 errors

**Step 2: Run linter**

Run: `npm run lint`
Expected: 0 errors

**Step 3: Run Rust checks**

Run: `cargo clippy -- -D warnings`
Expected: 0 errors (no Rust changes were made)

**Step 4: Run dev mode**

Run: `cargo tauri dev`
Expected: App launches, V3 mode shows the git panel in the right sidebar. Changes tab displays any file changes. Clicking a file shows the diff. CommitForm is visible at the bottom. Worktrees tab lists worktrees.

**Step 5: Manual test checklist**

- [ ] Git panel shows branch name
- [ ] Staged/unstaged/untracked sections appear with correct file counts
- [ ] Clicking a file highlights it and shows the diff below
- [ ] Stage button (+) on hover moves file to staged section
- [ ] Unstage button (−) on hover moves file to unstaged section
- [ ] "Stage All" / "Unstage All" buttons work
- [ ] CommitForm textarea accepts input
- [ ] Commit button is disabled when no staged files or empty message
- [ ] Commit button creates a commit and refreshes status
- [ ] ⌘+Enter shortcut triggers commit
- [ ] Worktrees tab shows existing worktrees
- [ ] Create worktree form works (creates branch + worktree)
- [ ] Remove worktree button works (for non-main worktrees)
- [ ] Auto-refresh updates status every 5 seconds
- [ ] Refresh button manually triggers status refresh
- [ ] Error messages appear in the commit form area when operations fail

**Step 6: Commit**

```
test: verify Phase 4 git integration UI
```

---

## Task 15: Update Migration Plan

**Files:**
- Modify: `MIGRATION_PLAN.md`

**Step 1: Mark Phase 4 tasks as completed**

Update the Phase 4 checklist section (around line 716) to mark completed items:

```markdown
### Phase 4: Git UI — COMPLETED YYYY-MM-DD
- [x] Create `GitStatusPanel` → `GitPanel` with tabs
- [x] Create `DiffViewer` component
- [x] Create `WorktreePanel` → `WorktreeTab` component
- [x] Wire up existing git commands via `gitStore.ts`
- [x] Test: git operations from UI
```

**Step 2: Commit**

```
docs: mark Phase 4 as completed in migration plan
```

---

## Summary

| Task | Component | New Files | Modified Files |
|------|-----------|-----------|----------------|
| 1 | Git types | `src/types/git.ts` | `src/types/index.ts` |
| 2 | Git store | `src/stores/gitStore.ts` | — |
| 3 | Polling hook | `src/hooks/useGitPolling.ts` | `src/hooks/index.ts` |
| 4 | Git helpers | `src/utils/gitHelpers.ts` | `src/utils/index.ts` |
| 5 | FileStatusBadge | `src/components/git/FileStatusBadge.tsx`, `src/components/git/index.ts` | `src/components/index.ts` |
| 6 | FileItem | `src/components/git/FileItem.tsx` | `src/components/git/index.ts` |
| 7 | ChangeSection | `src/components/git/ChangeSection.tsx` | `src/components/git/index.ts` |
| 8 | DiffViewer | `src/components/git/DiffViewer.tsx` | `src/components/git/index.ts` |
| 9 | CommitForm | `src/components/git/CommitForm.tsx` | `src/components/git/index.ts` |
| 10 | ChangesTab | `src/components/git/ChangesTab.tsx` | `src/components/git/index.ts` |
| 11 | WorktreeTab | `src/components/git/WorktreeTab.tsx` | `src/components/git/index.ts` |
| 12 | GitPanel | `src/components/git/GitPanel.tsx` | `src/components/git/index.ts`, `src/components/index.ts` |
| 13 | Wire into V3 | — | `src/components/v3/RightSidebar.tsx`, `src/components/v3/V3Shell.tsx` |
| 14 | Verification | — | — |
| 15 | Update plan | — | `MIGRATION_PLAN.md` |

**Total new files:** 12
**Total modified files:** 8
**Rust changes:** 0 (all backend commands already exist)
