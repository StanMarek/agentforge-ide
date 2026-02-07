/**
 * Zustand store for agent state management.
 *
 * Handles agent lifecycle operations and real-time event streaming from the Tauri backend.
 * @see src-tauri/src/agents/manager.rs for backend implementation
 * @see src-tauri/src/commands/agent_commands.rs for command definitions
 */

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  AgentId,
  AgentInfo,
  AgentConfig,
  AgentStatus,
  AgentSpawnedPayload,
  AgentOutputPayload,
  AgentStoppedPayload,
  AgentRestartedPayload,
  SpawnResponse,
  StopAllResponse,
  RestartResponse,
  TerminalSize,
} from "../types/agent";
import type {
  ClaudeEvent,
  PermissionDenial,
  AgentEventPayload,
  StatusChangePayload,
} from "../types/events";

/** Maximum buffer size per agent (1MB) to prevent memory leaks */
const MAX_BUFFER_SIZE = 1024 * 1024;

/** Maximum number of Claude events to store per agent to prevent memory leaks */
const MAX_EVENTS_PER_AGENT = 1000;

/** Output buffer entry for an agent */
interface OutputBuffer {
  /** Accumulated output bytes */
  data: Uint8Array;
  /** Last update timestamp */
  lastUpdate: number;
}

/** Maximum number of sent messages to store per agent */
const MAX_SENT_MESSAGES_PER_AGENT = 200;

/** Maximum number of agents visible in terminal grid */
const MAX_VISIBLE_AGENTS = 4;

/** View mode for agent display */
export type ViewMode = "terminal" | "chat";

/** Agent store state */
interface AgentState {
  /** Map of agent ID to agent info */
  agents: Map<AgentId, AgentInfo>;
  /** Map of agent ID to output buffer */
  outputBuffers: Map<AgentId, OutputBuffer>;
  /** Agent IDs currently visible in terminal grid */
  visibleAgentIds: AgentId[];
  /** Whether event listeners are active */
  listenersActive: boolean;
  /** Cleanup functions for listeners */
  unlistenFns: UnlistenFn[];
  /** Last error from initialization or operations */
  lastError: string | null;
  /** Whether initialization failed */
  initializationFailed: boolean;
  /** Map of agent ID to Claude events received (JSON mode) */
  agentEvents: Map<AgentId, ClaudeEvent[]>;
  /** Map of agent ID to pending permission denials (JSON mode) */
  pendingPermissions: Map<AgentId, PermissionDenial[]>;
  /** Map of agent ID to view mode (per-agent toggle) */
  agentViewModes: Map<AgentId, ViewMode>;
  /** Map of agent ID to sent user messages (for chat display) */
  sentMessages: Map<AgentId, { text: string; timestamp: number }[]>;
  /** Active agent ID for v3 thread view */
  activeAgentId: AgentId | null;
}

/** Agent store actions */
interface AgentActions {
  /** Set up Tauri event listeners */
  setupEventListeners: () => Promise<void>;
  /** Clean up event listeners */
  cleanupEventListeners: () => void;
  /** Spawn a new agent */
  spawnAgent: (name: string, config: AgentConfig) => Promise<SpawnResponse>;
  /** Stop an agent */
  stopAgent: (agentId: AgentId) => Promise<void>;
  /** Stop all agents */
  stopAllAgents: () => Promise<StopAllResponse>;
  /** Restart an agent */
  restartAgent: (agentId: AgentId) => Promise<RestartResponse>;
  /** Send input to an agent. Set isPermissionResponse to skip chat display. */
  sendInput: (agentId: AgentId, input: string, isPermissionResponse?: boolean) => Promise<void>;
  /** Resize an agent's terminal */
  resizeTerminal: (agentId: AgentId, size: TerminalSize) => Promise<void>;
  /** Get agent status */
  getAgentStatus: (agentId: AgentId) => Promise<AgentStatus>;
  /** Refresh agents list from backend */
  refreshAgents: () => Promise<void>;
  /** Get output buffer for an agent */
  getOutputBuffer: (agentId: AgentId) => Uint8Array | undefined;
  /** Clear output buffer for an agent */
  clearOutputBuffer: (agentId: AgentId) => void;
  /** Subscribe to output for an agent - returns unsubscribe function */
  subscribeToOutput: (
    agentId: AgentId,
    callback: (data: Uint8Array) => void
  ) => () => void;
  /** Clear the last error */
  clearError: () => void;
  /** Add agent to visible terminals (max 4) */
  addToVisible: (agentId: AgentId) => void;
  /** Remove agent from visible terminals */
  removeFromVisible: (agentId: AgentId) => void;
  /** Toggle agent visibility in terminal grid */
  toggleAgentVisibility: (agentId: AgentId) => void;
  /** Get events for an agent (JSON mode) */
  getAgentEvents: (agentId: AgentId) => ClaudeEvent[];
  /** Get pending permissions for an agent (JSON mode) */
  getPendingPermissions: (agentId: AgentId) => PermissionDenial[];
  /** Clear events for an agent */
  clearAgentEvents: (agentId: AgentId) => void;
  /** Set view mode for a specific agent */
  setAgentViewMode: (agentId: AgentId, mode: ViewMode) => void;
  /** Get view mode for a specific agent (defaults to chat) */
  getAgentViewMode: (agentId: AgentId) => ViewMode;
  /** Set active agent for v3 thread view */
  setActiveAgentId: (agentId: AgentId | null) => void;
  /** Get agents waiting for permission */
  getAgentsWaitingForPermission: () => AgentInfo[];
  /** Get working agents */
  getWorkingAgents: () => AgentInfo[];
  /** Get completed agents */
  getCompletedAgents: () => AgentInfo[];
}

type AgentStore = AgentState & AgentActions;

/** Output subscribers by agent ID */
const outputSubscribers = new Map<AgentId, Set<(data: Uint8Array) => void>>();

/** Get or create subscriber set for an agent */
function getSubscribers(agentId: AgentId): Set<(data: Uint8Array) => void> {
  let subs = outputSubscribers.get(agentId);
  if (!subs) {
    subs = new Set();
    outputSubscribers.set(agentId, subs);
  }
  return subs;
}

function selectFallbackActiveAgent(agents: Map<AgentId, AgentInfo>): AgentId | null {
  for (const agent of agents.values()) {
    if (agent.status !== "stopped") {
      return agent.id;
    }
  }
  for (const agent of agents.values()) {
    return agent.id;
  }
  return null;
}

export const useAgentStore = create<AgentStore>((set, get) => ({
  // Initial state
  agents: new Map(),
  outputBuffers: new Map(),
  visibleAgentIds: [],
  listenersActive: false,
  unlistenFns: [],
  lastError: null,
  initializationFailed: false,
  agentEvents: new Map(),
  pendingPermissions: new Map(),
  agentViewModes: new Map(), // Per-agent view mode, defaults to chat
  sentMessages: new Map(),
  activeAgentId: null,

  setupEventListeners: async () => {
    const state = get();
    if (state.listenersActive) {
      console.warn("Event listeners already active");
      return;
    }

    const unlistenFns: UnlistenFn[] = [];

    // Helper to cleanup on partial failure
    const cleanupOnError = () => {
      for (const unlisten of unlistenFns) {
        try {
          unlisten();
        } catch (e) {
          console.error("Error during cleanup:", e);
        }
      }
    };

    try {
      // Listen for agent:spawned events
      const unlistenSpawned = await listen<AgentSpawnedPayload>(
        "agent:spawned",
        (event) => {
          const { agent_id, name } = event.payload;

          set((state) => {
            const newAgents = new Map(state.agents);
            newAgents.set(agent_id, {
              id: agent_id,
              name,
              status: "starting",
            });
            return { agents: newAgents, activeAgentId: agent_id };
          });

          // Initialize output buffer for new agent
          set((state) => {
            const newBuffers = new Map(state.outputBuffers);
            newBuffers.set(agent_id, {
              data: new Uint8Array(0),
              lastUpdate: Date.now(),
            });
            return { outputBuffers: newBuffers };
          });

          // Auto-add to visible if under max capacity
          get().addToVisible(agent_id);
        }
      );
      unlistenFns.push(unlistenSpawned);

      // Listen for agent:output events
      const unlistenOutput = await listen<AgentOutputPayload>(
        "agent:output",
        (event) => {
          const { agent_id, data } = event.payload;
          const bytes = new Uint8Array(data);

          // Update output buffer with size limit
          set((state) => {
            const newBuffers = new Map(state.outputBuffers);
            const existing = newBuffers.get(agent_id);
            const existingData = existing?.data ?? new Uint8Array(0);

            // Calculate new size and trim if needed
            let combined: Uint8Array;
            const totalSize = existingData.length + bytes.length;

            if (totalSize > MAX_BUFFER_SIZE) {
              // Keep only the tail to stay under limit
              const trimAmount = totalSize - MAX_BUFFER_SIZE;
              const trimmedExisting = existingData.slice(trimAmount);
              combined = new Uint8Array(trimmedExisting.length + bytes.length);
              combined.set(trimmedExisting);
              combined.set(bytes, trimmedExisting.length);
            } else {
              combined = new Uint8Array(totalSize);
              combined.set(existingData);
              combined.set(bytes, existingData.length);
            }

            newBuffers.set(agent_id, {
              data: combined,
              lastUpdate: Date.now(),
            });
            return { outputBuffers: newBuffers };
          });

          // Notify subscribers
          const subscribers = outputSubscribers.get(agent_id);
          if (subscribers) {
            for (const callback of subscribers) {
              try {
                callback(bytes);
              } catch (err) {
                console.error(
                  `Output subscriber error for agent ${agent_id}:`,
                  err
                );
              }
            }
          }
        }
      );
      unlistenFns.push(unlistenOutput);

      // Listen for agent:stopped events
      const unlistenStopped = await listen<AgentStoppedPayload>(
        "agent:stopped",
        (event) => {
          const { agent_id } = event.payload;

          set((state) => {
            const newAgents = new Map(state.agents);
            const agent = newAgents.get(agent_id);
            if (agent) {
              newAgents.set(agent_id, { ...agent, status: "stopped" });
            }

            // Auto-remove stopped agents from visible grid to prevent orphan references
            const newVisibleAgentIds = state.visibleAgentIds.filter(
              (id) => id !== agent_id
            );

            const activeAgentId =
              state.activeAgentId === agent_id
                ? selectFallbackActiveAgent(newAgents)
                : state.activeAgentId && newAgents.has(state.activeAgentId)
                  ? state.activeAgentId
                  : selectFallbackActiveAgent(newAgents);

            return {
              agents: newAgents,
              visibleAgentIds: newVisibleAgentIds,
              activeAgentId,
            };
          });
        }
      );
      unlistenFns.push(unlistenStopped);

      // Listen for agent:restarted events
      const unlistenRestarted = await listen<AgentRestartedPayload>(
        "agent:restarted",
        (event) => {
          const { old_agent_id, new_agent_id, name } = event.payload;

          set((state) => {
            const newAgents = new Map(state.agents);

            // Mark old agent as stopped
            const oldAgent = newAgents.get(old_agent_id);
            if (oldAgent) {
              newAgents.set(old_agent_id, { ...oldAgent, status: "stopped" });
            }

            // Add new agent
            newAgents.set(new_agent_id, {
              id: new_agent_id,
              name,
              status: "starting",
            });

            // Replace old agent with new agent in visible list
            const newVisibleAgentIds = state.visibleAgentIds.map((id) =>
              id === old_agent_id ? new_agent_id : id
            );

            const activeAgentId =
              state.activeAgentId === old_agent_id
                ? new_agent_id
                : state.activeAgentId;

            return {
              agents: newAgents,
              visibleAgentIds: newVisibleAgentIds,
              activeAgentId,
            };
          });

          // Initialize output buffer for new agent
          set((state) => {
            const newBuffers = new Map(state.outputBuffers);
            newBuffers.set(new_agent_id, {
              data: new Uint8Array(0),
              lastUpdate: Date.now(),
            });
            return { outputBuffers: newBuffers };
          });

          // Transfer subscribers from old agent to new agent
          const oldSubs = outputSubscribers.get(old_agent_id);
          if (oldSubs && oldSubs.size > 0) {
            const newSubs = getSubscribers(new_agent_id);
            for (const sub of oldSubs) {
              newSubs.add(sub);
            }
            outputSubscribers.delete(old_agent_id);
          }
        }
      );
      unlistenFns.push(unlistenRestarted);

      // Listen for agent:event (JSON mode - structured Claude events)
      const unlistenEvent = await listen<AgentEventPayload>(
        "agent:event",
        (event) => {
          const { agent_id, event: claudeEvent } = event.payload;

          set((state) => {
            const newEvents = new Map(state.agentEvents);
            const existing = newEvents.get(agent_id) ?? [];
            // Limit stored events to prevent unbounded memory growth
            const updated = [...existing, claudeEvent];
            if (updated.length > MAX_EVENTS_PER_AGENT) {
              // Keep most recent events, drop oldest
              newEvents.set(agent_id, updated.slice(-MAX_EVENTS_PER_AGENT));
            } else {
              newEvents.set(agent_id, updated);
            }
            return { agentEvents: newEvents };
          });
        }
      );
      unlistenFns.push(unlistenEvent);

      // Listen for agent:status-changed (JSON mode)
      const unlistenStatusChanged = await listen<StatusChangePayload>(
        "agent:status-changed",
        (event) => {
          const { agent_id, status, permission_denials } = event.payload;

          set((state) => {
            const newAgents = new Map(state.agents);
            const agent = newAgents.get(agent_id);
            if (agent) {
              newAgents.set(agent_id, { ...agent, status });
            }

            const newPermissions = new Map(state.pendingPermissions);
            if (permission_denials && permission_denials.length > 0) {
              newPermissions.set(agent_id, permission_denials);
            } else {
              newPermissions.delete(agent_id);
            }

            return { agents: newAgents, pendingPermissions: newPermissions };
          });
        }
      );
      unlistenFns.push(unlistenStatusChanged);

      set({
        listenersActive: true,
        unlistenFns,
        initializationFailed: false,
        lastError: null,
      });
    } catch (err) {
      cleanupOnError();
      const errorMessage =
        err instanceof Error ? err.message : "Failed to setup event listeners";
      console.error("[AgentStore] Failed to setup event listeners:", err);
      set({
        listenersActive: false,
        unlistenFns: [],
        initializationFailed: true,
        lastError: errorMessage,
      });
      throw err;
    }
  },

  cleanupEventListeners: () => {
    const { unlistenFns } = get();
    for (const unlisten of unlistenFns) {
      try {
        unlisten();
      } catch (err) {
        console.error("[AgentStore] Error during listener cleanup:", err);
      }
    }
    set({ listenersActive: false, unlistenFns: [] });
  },

  spawnAgent: async (name, config) => {
    try {
      const response = await invoke<SpawnResponse>("spawn_agent", {
        name,
        config,
      });
      return response;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to spawn agent";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  stopAgent: async (agentId) => {
    try {
      await invoke("stop_agent", { id: agentId });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to stop agent";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  stopAllAgents: async () => {
    try {
      const response = await invoke<StopAllResponse>("stop_all_agents");
      return response;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to stop all agents";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  restartAgent: async (agentId) => {
    try {
      const response = await invoke<RestartResponse>("restart_agent", {
        id: agentId,
      });
      return response;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to restart agent";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  sendInput: async (agentId, input, isPermissionResponse = false) => {
    try {
      await invoke("send_agent_input", { id: agentId, input });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to send input";
      set({ lastError: errorMessage });
      throw err;
    }

    // Track user messages for chat display after successful delivery
    if (!isPermissionResponse) {
      set((state) => {
        const newSentMessages = new Map(state.sentMessages);
        const existing = newSentMessages.get(agentId) ?? [];
        const updated = [...existing, { text: input, timestamp: Date.now() }];
        // Cap size to prevent unbounded growth
        if (updated.length > MAX_SENT_MESSAGES_PER_AGENT) {
          newSentMessages.set(agentId, updated.slice(-MAX_SENT_MESSAGES_PER_AGENT));
        } else {
          newSentMessages.set(agentId, updated);
        }
        return { sentMessages: newSentMessages };
      });
    }
  },

  resizeTerminal: async (agentId, size) => {
    try {
      await invoke("resize_agent_terminal", {
        id: agentId,
        cols: size.cols,
        rows: size.rows,
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to resize terminal";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  getAgentStatus: async (agentId) => {
    try {
      const status = await invoke<AgentStatus>("get_agent_status", {
        id: agentId,
      });
      return status;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get agent status";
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
      set((state) => ({
        agents: agentMap,
        activeAgentId:
          state.activeAgentId && agentMap.has(state.activeAgentId)
            ? state.activeAgentId
            : selectFallbackActiveAgent(agentMap),
      }));
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to refresh agents";
      set({ lastError: errorMessage });
      throw err;
    }
  },

  getOutputBuffer: (agentId) => {
    return get().outputBuffers.get(agentId)?.data;
  },

  clearOutputBuffer: (agentId) => {
    set((state) => {
      const newBuffers = new Map(state.outputBuffers);
      newBuffers.set(agentId, {
        data: new Uint8Array(0),
        lastUpdate: Date.now(),
      });
      return { outputBuffers: newBuffers };
    });
  },

  subscribeToOutput: (agentId, callback) => {
    const subscribers = getSubscribers(agentId);
    subscribers.add(callback);

    // Return unsubscribe function
    return () => {
      subscribers.delete(callback);
      if (subscribers.size === 0) {
        outputSubscribers.delete(agentId);
      }
    };
  },

  clearError: () => {
    set({ lastError: null });
  },

  addToVisible: (agentId) => {
    const state = get();

    // Don't add if already visible
    if (state.visibleAgentIds.includes(agentId)) {
      return;
    }

    // Show error if at max capacity
    if (state.visibleAgentIds.length >= MAX_VISIBLE_AGENTS) {
      set({
        lastError: `Maximum ${MAX_VISIBLE_AGENTS} agents can be visible at once. Close an agent to add another.`,
      });
      return;
    }

    set((state) => ({
      visibleAgentIds: [...state.visibleAgentIds, agentId],
    }));
  },

  removeFromVisible: (agentId) => {
    set((state) => ({
      visibleAgentIds: state.visibleAgentIds.filter((id) => id !== agentId),
    }));
  },

  toggleAgentVisibility: (agentId) => {
    const state = get();
    if (state.visibleAgentIds.includes(agentId)) {
      get().removeFromVisible(agentId);
    } else {
      get().addToVisible(agentId);
    }
  },

  getAgentEvents: (agentId) => {
    return get().agentEvents.get(agentId) ?? [];
  },

  getPendingPermissions: (agentId) => {
    return get().pendingPermissions.get(agentId) ?? [];
  },

  clearAgentEvents: (agentId) => {
    set((state) => {
      const newEvents = new Map(state.agentEvents);
      newEvents.delete(agentId);
      return { agentEvents: newEvents };
    });
  },

  setAgentViewMode: (agentId, mode) => {
    set((state) => {
      const newViewModes = new Map(state.agentViewModes);
      newViewModes.set(agentId, mode);
      return { agentViewModes: newViewModes };
    });
  },

  getAgentViewMode: (agentId) => {
    return get().agentViewModes.get(agentId) ?? "chat";
  },

  setActiveAgentId: (agentId) => {
    set({ activeAgentId: agentId });
  },

  getAgentsWaitingForPermission: () => {
    const { agents } = get();
    return Array.from(agents.values()).filter(
      (a) => a.status === "waiting_for_permission"
    );
  },

  getWorkingAgents: () => {
    const { agents } = get();
    return Array.from(agents.values()).filter(
      (a) =>
        a.status === "working" || a.status === "running" || a.status === "busy" || a.status === "starting"
    );
  },

  getCompletedAgents: () => {
    const { agents } = get();
    return Array.from(agents.values()).filter((a) => a.status === "completed");
  },
}));
