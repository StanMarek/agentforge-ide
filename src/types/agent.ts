/**
 * Agent types matching backend Rust definitions.
 * @see src-tauri/src/agents/manager.rs
 */

/** UUID string type for agent identifiers */
export type AgentId = string;

/** Output mode for agent communication */
export type OutputMode = "terminal" | "json";

/** Agent status matching Rust AgentStatus enum (snake_case serialization) */
export type AgentStatus =
  | "idle"
  | "starting"
  | "running"
  | "busy"
  | "working"
  | "waiting_for_permission"
  | "stopping"
  | "stopped"
  | "completed"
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
  /** Initial prompt to send to the agent */
  initial_prompt?: string;
  /** Output mode: "terminal" or "json" (defaults to "json") */
  output_mode?: OutputMode;
  /** Skip permission prompts (defaults to true for IDE workflow) */
  dangerously_skip_permissions?: boolean;
}

/** Agent info returned by list_agents command */
export interface AgentInfo {
  id: AgentId;
  name: string;
  status: AgentStatus;
}

/** Response from spawn_agent command */
export interface SpawnResponse {
  id: AgentId;
  name: string;
}

/** Details about a failed agent stop operation */
export interface StopFailure {
  agent_id: AgentId;
  error: string;
}

/** Response from stop_all_agents command */
export interface StopAllResponse {
  stopped_count: number;
  stopped_ids: AgentId[];
  failed_count: number;
  failures: StopFailure[];
}

/** Response from restart_agent command */
export interface RestartResponse {
  old_id: AgentId;
  new_id: AgentId;
}

/** Terminal size dimensions */
export interface TerminalSize {
  cols: number;
  rows: number;
}
