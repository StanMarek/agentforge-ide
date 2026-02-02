/**
 * Agent types matching backend Rust definitions.
 * @see src-tauri/src/agents/manager.rs
 */

/** UUID string type for agent identifiers */
export type AgentId = string;

/** Agent status matching Rust AgentStatus enum (snake_case serialization) */
export type AgentStatus =
  | "idle"
  | "starting"
  | "running"
  | "busy"
  | "stopping"
  | "stopped"
  | { error: string };

/** Event payload for agent:spawned */
export interface AgentSpawnedPayload {
  agent_id: AgentId;
  name: string;
}

/** Event payload for agent:output */
export interface AgentOutputPayload {
  agent_id: AgentId;
  /** Raw bytes from PTY output */
  data: number[];
}

/** Event payload for agent:stopped */
export interface AgentStoppedPayload {
  agent_id: AgentId;
}

/** Event payload for agent:restarted */
export interface AgentRestartedPayload {
  old_agent_id: AgentId;
  new_agent_id: AgentId;
  name: string;
}

/** Agent configuration for spawning */
export interface AgentConfig {
  working_dir: string;
  model?: string;
  max_turns?: number;
  allowed_tools?: string[];
  system_prompt?: string;
  env?: Record<string, string>;
  terminal_size?: [number, number];
}

/** Agent info returned by list_agents command */
export interface AgentInfo {
  id: AgentId;
  name: string;
  status: AgentStatus;
  working_dir: string;
  model?: string;
  created_at: string;
  worktree_path?: string;
}

/** Response from spawn_agent command */
export interface SpawnResponse {
  agent_id: AgentId;
  name: string;
}

/** Response from stop_all_agents command */
export interface StopAllResponse {
  stopped_count: number;
  failed_count: number;
  failures: Array<{ agent_id: AgentId; error: string }>;
}

/** Response from restart_agent command */
export interface RestartResponse {
  old_agent_id: AgentId;
  new_agent_id: AgentId;
  name: string;
}

/** Terminal size dimensions */
export interface TerminalSize {
  cols: number;
  rows: number;
}
