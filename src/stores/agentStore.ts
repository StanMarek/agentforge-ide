/**
 * Zustand store for agent state management.
 *
 * Handles agent lifecycle operations and real-time event streaming from the Tauri backend.
 * @see src-tauri/src/agents/manager.rs for backend implementation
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

/** Output buffer entry for an agent */
interface OutputBuffer {
  /** Accumulated output bytes */
  data: Uint8Array;
  /** Last update timestamp */
  lastUpdate: number;
}

/** Agent store state */
interface AgentState {
  /** Map of agent ID to agent info */
  agents: Map<AgentId, AgentInfo>;
  /** Map of agent ID to output buffer */
  outputBuffers: Map<AgentId, OutputBuffer>;
  /** Whether event listeners are active */
  listenersActive: boolean;
  /** Cleanup functions for listeners */
  unlistenFns: UnlistenFn[];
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
  /** Send input to an agent */
  sendInput: (agentId: AgentId, input: string) => Promise<void>;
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

export const useAgentStore = create<AgentStore>((set, get) => ({
  // Initial state
  agents: new Map(),
  outputBuffers: new Map(),
  listenersActive: false,
  unlistenFns: [],

  setupEventListeners: async () => {
    const state = get();
    if (state.listenersActive) {
      console.warn("Event listeners already active");
      return;
    }

    const unlistenFns: UnlistenFn[] = [];

    // Listen for agent:spawned events
    const unlistenSpawned = await listen<AgentSpawnedPayload>(
      "agent:spawned",
      (event) => {
        const { agent_id, name } = event.payload;
        console.log(`[Event] agent:spawned - ${name} (${agent_id})`);

        set((state) => {
          const newAgents = new Map(state.agents);
          newAgents.set(agent_id, {
            id: agent_id,
            name,
            status: "starting",
            working_dir: "",
            created_at: new Date().toISOString(),
          });
          return { agents: newAgents };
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
      }
    );
    unlistenFns.push(unlistenSpawned);

    // Listen for agent:output events
    const unlistenOutput = await listen<AgentOutputPayload>(
      "agent:output",
      (event) => {
        const { agent_id, data } = event.payload;
        const bytes = new Uint8Array(data);

        // Update output buffer
        set((state) => {
          const newBuffers = new Map(state.outputBuffers);
          const existing = newBuffers.get(agent_id);
          const existingData = existing?.data ?? new Uint8Array(0);

          // Concatenate new data to existing buffer
          const combined = new Uint8Array(existingData.length + bytes.length);
          combined.set(existingData);
          combined.set(bytes, existingData.length);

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
              console.error("Output subscriber error:", err);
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
        console.log(`[Event] agent:stopped - ${agent_id}`);

        set((state) => {
          const newAgents = new Map(state.agents);
          const agent = newAgents.get(agent_id);
          if (agent) {
            newAgents.set(agent_id, { ...agent, status: "stopped" });
          }
          return { agents: newAgents };
        });
      }
    );
    unlistenFns.push(unlistenStopped);

    // Listen for agent:restarted events
    const unlistenRestarted = await listen<AgentRestartedPayload>(
      "agent:restarted",
      (event) => {
        const { old_agent_id, new_agent_id, name } = event.payload;
        console.log(
          `[Event] agent:restarted - ${name} (${old_agent_id} -> ${new_agent_id})`
        );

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
            working_dir: oldAgent?.working_dir ?? "",
            created_at: new Date().toISOString(),
          });

          return { agents: newAgents };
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

    set({ listenersActive: true, unlistenFns });
    console.log("[AgentStore] Event listeners set up");
  },

  cleanupEventListeners: () => {
    const { unlistenFns } = get();
    for (const unlisten of unlistenFns) {
      unlisten();
    }
    set({ listenersActive: false, unlistenFns: [] });
    console.log("[AgentStore] Event listeners cleaned up");
  },

  spawnAgent: async (name, config) => {
    const response = await invoke<SpawnResponse>("spawn_agent", {
      name,
      config,
    });
    return response;
  },

  stopAgent: async (agentId) => {
    await invoke("stop_agent", { agentId });
  },

  stopAllAgents: async () => {
    const response = await invoke<StopAllResponse>("stop_all_agents");
    return response;
  },

  restartAgent: async (agentId) => {
    const response = await invoke<RestartResponse>("restart_agent", {
      agentId,
    });
    return response;
  },

  sendInput: async (agentId, input) => {
    await invoke("send_agent_input", { agentId, input });
  },

  resizeTerminal: async (agentId, size) => {
    await invoke("resize_agent_terminal", {
      agentId,
      cols: size.cols,
      rows: size.rows,
    });
  },

  getAgentStatus: async (agentId) => {
    const status = await invoke<AgentStatus>("get_agent_status", { agentId });
    return status;
  },

  refreshAgents: async () => {
    const agents = await invoke<AgentInfo[]>("list_agents");
    const agentMap = new Map<AgentId, AgentInfo>();
    for (const agent of agents) {
      agentMap.set(agent.id, agent);
    }
    set({ agents: agentMap });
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
}));
