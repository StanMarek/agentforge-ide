/**
 * Zustand store for project and worktree state management.
 *
 * Handles project lifecycle, worktree management, and agent coordination.
 * @see src-tauri/src/commands/project_commands.rs
 * @see src-tauri/src/commands/workspace_commands.rs
 */

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  ProjectInfo,
  WorktreeInfo,
  AgentInfo,
  RequirementsStatus,
  AgentSpawnedPayload,
  AgentStoppedPayload,
  GitStatus,
  WorktreeId,
  AgentId,
} from "../types/project";

/** Project store state */
interface ProjectState {
  /** Current project (one per window) */
  project: ProjectInfo | null;
  /** Managed worktrees for current project */
  worktrees: Map<WorktreeId, WorktreeInfo>;
  /** Active agents */
  agents: Map<AgentId, AgentInfo>;
  /** Currently selected worktree */
  selectedWorktreeId: WorktreeId | null;
  /** Requirements status */
  requirements: RequirementsStatus | null;
  /** Git status for selected worktree */
  gitStatus: GitStatus | null;
  /** Git diff content for selected worktree */
  diffContent: string | null;
  /** Loading state */
  isLoading: boolean;
  /** Last error */
  lastError: string | null;
  /** Event listeners active */
  listenersActive: boolean;
  /** Cleanup functions for listeners */
  unlistenFns: UnlistenFn[];
}

/** Project store actions */
interface ProjectActions {
  // Setup
  setupEventListeners: () => Promise<void>;
  cleanupEventListeners: () => void;
  checkRequirements: () => Promise<void>;
  clearError: () => void;

  // Project operations
  openProject: (path: string) => Promise<ProjectInfo>;
  closeProject: () => Promise<void>;
  getProject: () => Promise<void>;

  // Worktree operations
  refreshWorktrees: () => Promise<void>;
  createWorktree: (branchName: string, task?: string) => Promise<WorktreeInfo>;
  deleteWorktree: (worktreeId: WorktreeId) => Promise<void>;
  selectWorktree: (worktreeId: WorktreeId | null) => void;
  refreshWorktreeStatus: (worktreeId: WorktreeId) => Promise<void>;

  // Agent operations
  spawnAgentForWorktree: (
    worktreeId: WorktreeId,
    model?: string,
    resume?: boolean
  ) => Promise<AgentId>;
  stopAgentForWorktree: (worktreeId: WorktreeId) => Promise<void>;
  openWorktreeTerminal: (worktreeId: WorktreeId) => Promise<void>;
  refreshAgents: () => Promise<void>;

  // Git operations
  refreshGitStatus: (worktreeId: WorktreeId) => Promise<void>;
  refreshDiff: (worktreeId: WorktreeId, filePath?: string) => Promise<void>;
  stageFile: (filePath: string) => Promise<void>;
  unstageFile: (filePath: string) => Promise<void>;
  commit: (message: string) => Promise<string>;

  // Merge operations
  mergeWorktree: (worktreeId: WorktreeId) => Promise<MergeResult>;
}

/** Merge result from backend */
interface MergeResult {
  success: boolean;
  message: string;
  commit_hash: string | null;
}

type ProjectStore = ProjectState & ProjectActions;

export const useProjectStore = create<ProjectStore>((set, get) => ({
  // Initial state
  project: null,
  worktrees: new Map(),
  agents: new Map(),
  selectedWorktreeId: null,
  requirements: null,
  gitStatus: null,
  diffContent: null,
  isLoading: false,
  lastError: null,
  listenersActive: false,
  unlistenFns: [],

  setupEventListeners: async () => {
    const state = get();
    if (state.listenersActive) {
      console.warn("Event listeners already active");
      return;
    }

    const unlistenFns: UnlistenFn[] = [];

    try {
      // Listen for agent:spawned events
      const unlistenSpawned = await listen<AgentSpawnedPayload>(
        "agent:spawned",
        (event) => {
          const { agent_id, name, worktree_id } = event.payload;
          console.log(`[Event] agent:spawned - ${name} (${agent_id})`);

          set((state) => {
            const newAgents = new Map(state.agents);
            newAgents.set(agent_id, {
              id: agent_id,
              name,
              status: "running",
              worktree_id,
            });

            // Update worktree status if linked
            const newWorktrees = new Map(state.worktrees);
            if (worktree_id) {
              const worktree = newWorktrees.get(worktree_id);
              if (worktree) {
                newWorktrees.set(worktree_id, {
                  ...worktree,
                  agent_id,
                  status: "agent_running",
                });
              }
            }

            return { agents: newAgents, worktrees: newWorktrees };
          });
        }
      );
      unlistenFns.push(unlistenSpawned);

      // Listen for agent:stopped events
      const unlistenStopped = await listen<AgentStoppedPayload>(
        "agent:stopped",
        (event) => {
          const { agent_id } = event.payload;
          console.log(`[Event] agent:stopped - ${agent_id}`);

          set((state) => {
            const newAgents = new Map(state.agents);
            const agent = newAgents.get(agent_id);
            if (agent) {
              newAgents.set(agent_id, { ...agent, status: "stopped" });
            }

            // Update worktree status if linked
            const newWorktrees = new Map(state.worktrees);
            if (agent?.worktree_id) {
              const worktree = newWorktrees.get(agent.worktree_id);
              if (worktree) {
                newWorktrees.set(agent.worktree_id, {
                  ...worktree,
                  status: "idle", // Will be updated by git status check
                });
              }
            }

            return { agents: newAgents, worktrees: newWorktrees };
          });
        }
      );
      unlistenFns.push(unlistenStopped);

      set({ listenersActive: true, unlistenFns });
      console.log("[ProjectStore] Event listeners set up");
    } catch (err) {
      for (const unlisten of unlistenFns) {
        try {
          unlisten();
        } catch (e) {
          console.error("Error during cleanup:", e);
        }
      }
      const errorMessage =
        err instanceof Error ? err.message : "Failed to setup event listeners";
      console.error("[ProjectStore] Failed to setup event listeners:", err);
      set({ lastError: errorMessage });
      throw err;
    }
  },

  cleanupEventListeners: () => {
    const { unlistenFns } = get();
    for (const unlisten of unlistenFns) {
      try {
        unlisten();
      } catch (err) {
        console.error("[ProjectStore] Error during listener cleanup:", err);
      }
    }
    set({ listenersActive: false, unlistenFns: [] });
    console.log("[ProjectStore] Event listeners cleaned up");
  },

  checkRequirements: async () => {
    try {
      const requirements = await invoke<RequirementsStatus>("check_requirements");
      set({ requirements });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to check requirements";
      set({ lastError: errorMessage });
    }
  },

  clearError: () => set({ lastError: null }),

  openProject: async (path) => {
    set({ isLoading: true, lastError: null });
    try {
      const project = await invoke<ProjectInfo>("open_project", { path });
      set({ project, worktrees: new Map(), selectedWorktreeId: null });
      // Refresh worktrees after opening project
      await get().refreshWorktrees();
      return project;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to open project";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  closeProject: async () => {
    set({ isLoading: true, lastError: null });
    try {
      await invoke("close_project");
      set({
        project: null,
        worktrees: new Map(),
        agents: new Map(),
        selectedWorktreeId: null,
        gitStatus: null,
        diffContent: null,
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to close project";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  getProject: async () => {
    try {
      const project = await invoke<ProjectInfo | null>("get_project");
      set({ project });
      if (project) {
        await get().refreshWorktrees();
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get project";
      set({ lastError: errorMessage });
    }
  },

  refreshWorktrees: async () => {
    try {
      const worktrees = await invoke<WorktreeInfo[]>("list_managed_worktrees");
      const worktreeMap = new Map<WorktreeId, WorktreeInfo>();
      for (const worktree of worktrees) {
        worktreeMap.set(worktree.id, worktree);
      }
      set({ worktrees: worktreeMap });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to list worktrees";
      set({ lastError: errorMessage });
    }
  },

  createWorktree: async (branchName, task) => {
    set({ isLoading: true, lastError: null });
    try {
      const worktree = await invoke<WorktreeInfo>("create_managed_worktree", {
        branchName,
        task: task || null,
      });
      set((state) => {
        const newWorktrees = new Map(state.worktrees);
        newWorktrees.set(worktree.id, worktree);
        return { worktrees: newWorktrees, selectedWorktreeId: worktree.id };
      });
      return worktree;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create worktree";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  deleteWorktree: async (worktreeId) => {
    set({ isLoading: true, lastError: null });
    try {
      await invoke("delete_managed_worktree", { worktreeId });
      set((state) => {
        const newWorktrees = new Map(state.worktrees);
        newWorktrees.delete(worktreeId);
        return {
          worktrees: newWorktrees,
          selectedWorktreeId:
            state.selectedWorktreeId === worktreeId
              ? null
              : state.selectedWorktreeId,
        };
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to delete worktree";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  selectWorktree: (worktreeId) => {
    set({ selectedWorktreeId: worktreeId, gitStatus: null, diffContent: null });
    if (worktreeId) {
      // Refresh git status for selected worktree
      get().refreshGitStatus(worktreeId);
      get().refreshDiff(worktreeId);
    }
  },

  refreshWorktreeStatus: async (worktreeId) => {
    try {
      const worktree = await invoke<WorktreeInfo>("refresh_worktree_status", {
        worktreeId,
      });
      set((state) => {
        const newWorktrees = new Map(state.worktrees);
        newWorktrees.set(worktreeId, worktree);
        return { worktrees: newWorktrees };
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to refresh worktree status";
      set({ lastError: errorMessage });
    }
  },

  spawnAgentForWorktree: async (worktreeId, model, resume = false) => {
    set({ isLoading: true, lastError: null });
    try {
      const agentId = await invoke<AgentId>("spawn_agent_for_worktree", {
        worktreeId,
        model: model || null,
        resume,
      });
      return agentId;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to spawn agent";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  stopAgentForWorktree: async (worktreeId) => {
    try {
      await invoke("stop_agent_for_worktree", { worktreeId });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to stop agent";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  openWorktreeTerminal: async (worktreeId) => {
    try {
      await invoke("open_worktree_terminal", { worktreeId });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to open terminal";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  refreshAgents: async () => {
    try {
      const agents = await invoke<AgentInfo[]>("list_agents");
      const agentMap = new Map<AgentId, AgentInfo>();
      for (const agent of agents) {
        agentMap.set(agent.id, agent);
      }
      set({ agents: agentMap });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to list agents";
      set({ lastError: errorMessage });
    }
  },

  refreshGitStatus: async (worktreeId) => {
    const worktree = get().worktrees.get(worktreeId);
    if (!worktree) return;

    try {
      const gitStatus = await invoke<GitStatus>("git_status", {
        path: worktree.path,
      });
      set({ gitStatus });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get git status";
      set({ lastError: errorMessage });
    }
  },

  refreshDiff: async (worktreeId, filePath) => {
    const worktree = get().worktrees.get(worktreeId);
    if (!worktree) return;

    try {
      const diffContent = await invoke<string>("git_diff", {
        path: worktree.path,
        filePath: filePath || null,
      });
      set({ diffContent });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get diff";
      set({ lastError: errorMessage });
    }
  },

  stageFile: async (filePath) => {
    const { selectedWorktreeId, worktrees } = get();
    if (!selectedWorktreeId) return;
    const worktree = worktrees.get(selectedWorktreeId);
    if (!worktree) return;

    try {
      await invoke("git_stage", { path: worktree.path, filePath });
      // Refresh git status
      await get().refreshGitStatus(selectedWorktreeId);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to stage file";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  unstageFile: async (filePath) => {
    const { selectedWorktreeId, worktrees } = get();
    if (!selectedWorktreeId) return;
    const worktree = worktrees.get(selectedWorktreeId);
    if (!worktree) return;

    try {
      await invoke("git_unstage", { path: worktree.path, filePath });
      // Refresh git status
      await get().refreshGitStatus(selectedWorktreeId);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to unstage file";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  commit: async (message) => {
    const { selectedWorktreeId, worktrees } = get();
    if (!selectedWorktreeId) throw new Error("No worktree selected");
    const worktree = worktrees.get(selectedWorktreeId);
    if (!worktree) throw new Error("Worktree not found");

    set({ isLoading: true });
    try {
      const commitHash = await invoke<string>("git_commit", {
        path: worktree.path,
        message,
      });
      // Refresh git status and worktree status
      await get().refreshGitStatus(selectedWorktreeId);
      await get().refreshWorktreeStatus(selectedWorktreeId);
      return commitHash;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to commit";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  mergeWorktree: async (worktreeId) => {
    set({ isLoading: true, lastError: null });
    try {
      const result = await invoke<MergeResult>("merge_worktree", { worktreeId });
      // Remove from local state
      set((state) => {
        const newWorktrees = new Map(state.worktrees);
        newWorktrees.delete(worktreeId);
        return {
          worktrees: newWorktrees,
          selectedWorktreeId:
            state.selectedWorktreeId === worktreeId
              ? null
              : state.selectedWorktreeId,
          gitStatus: state.selectedWorktreeId === worktreeId ? null : state.gitStatus,
          diffContent: state.selectedWorktreeId === worktreeId ? null : state.diffContent,
        };
      });
      return result;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to merge worktree";
      set({ lastError: errorMessage });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },
}));
