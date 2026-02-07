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

/** Git repository status — mirrors Rust GitStatus */
interface GitStatus {
  branch: string | null;
  is_clean: boolean;
  staged: string[];
  unstaged: string[];
  untracked: string[];
}

/** Worktree information — mirrors Rust WorktreeInfo */
interface WorktreeInfo {
  path: string;
  branch: string;
  is_main: boolean;
}

/** Active tab in the git panel */
export type GitTab = "changes" | "worktrees";

/** Git store state */
interface GitState {
  repoPath: string | null;
  status: GitStatus | null;
  loading: boolean;
  lastError: string | null;
  diffs: Map<string, string>;
  selectedFile: string | null;
  diffLoading: boolean;
  worktrees: WorktreeInfo[];
  activeTab: GitTab;
}

/** Git store actions */
interface GitActions {
  setRepoPath: (path: string) => void;
  refreshStatus: () => Promise<void>;
  fetchDiff: (filePath: string) => Promise<void>;
  stageFile: (filePath: string) => Promise<void>;
  unstageFile: (filePath: string) => Promise<void>;
  stageAll: () => Promise<void>;
  unstageAll: () => Promise<void>;
  commit: (message: string) => Promise<string>;
  selectFile: (filePath: string | null) => void;
  clearError: () => void;
  refreshWorktrees: () => Promise<void>;
  createWorktree: (branch: string, path: string) => Promise<WorktreeInfo>;
  removeWorktree: (path: string) => Promise<void>;
  setActiveTab: (tab: GitTab) => void;
}

type GitStore = GitState & GitActions;

export const useGitStore = create<GitStore>((set, get) => ({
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
      const diff = await invoke<string>("git_diff", { path: repoPath, filePath });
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
      const hash = await invoke<string>("git_commit", { path: repoPath, message });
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
      const worktrees = await invoke<WorktreeInfo[]>("list_worktrees", { repoPath });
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
      const info = await invoke<WorktreeInfo>("create_worktree", { repoPath, branch, path });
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
