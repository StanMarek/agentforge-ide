/**
 * Claude Code JSON event types.
 * Matches backend Rust definitions in src-tauri/src/agents/events.rs
 */

import type { AgentId } from "./agent";

// === Top-Level Event ===

/** Top-level Claude event discriminated by type */
export type ClaudeEvent =
  | SystemEvent
  | AssistantEvent
  | UserEvent
  | ResultEvent;

// === System Events ===

/** System event base with type discriminator */
export interface SystemEventBase {
  type: "system";
  session_id: string;
  uuid: string;
}

/** System init event */
export interface SystemInitEvent extends SystemEventBase {
  subtype: "init";
  cwd: string;
  tools?: string[];
  model: string;
  permissionMode: string;
  claude_code_version: string;
}

/** System hook started event */
export interface SystemHookStartedEvent extends SystemEventBase {
  subtype: "hook_started";
  hook_id: string;
  hook_name: string;
  hook_event: string;
}

/** System hook response event */
export interface SystemHookResponseEvent extends SystemEventBase {
  subtype: "hook_response";
  hook_id: string;
  hook_name: string;
  hook_event: string;
  outcome: string;
  output?: string;
  exit_code?: number;
}

/** All system event types */
export type SystemEvent =
  | SystemInitEvent
  | SystemHookStartedEvent
  | SystemHookResponseEvent;

// === Assistant Events ===

/** Assistant event containing model response */
export interface AssistantEvent {
  type: "assistant";
  message: AssistantMessage;
  session_id: string;
  uuid: string;
  parent_tool_use_id?: string | null;
}

/** Message content from the assistant */
export interface AssistantMessage {
  id: string;
  model: string;
  type: string;
  role: string;
  content: ContentBlock[];
  usage?: UsageInfo;
  stop_reason?: string | null;
}

/** Content block within an assistant message */
export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };

/** Token usage information */
export interface UsageInfo {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

// === User Events ===

/** User event containing tool results */
export interface UserEvent {
  type: "user";
  message: UserMessage;
  session_id: string;
  uuid: string;
  tool_use_result?: unknown;
}

/** User message containing tool results */
export interface UserMessage {
  role: string;
  content: ToolResultBlock[];
}

/** Tool result block from user message */
export interface ToolResultBlock {
  type: string;
  tool_use_id: string;
  content: string;
  is_error: boolean;
}

// === Result Events ===

/** Result event marking session completion */
export interface ResultEvent {
  type: "result";
  subtype: ResultSubtype;
  is_error: boolean;
  duration_ms: number;
  duration_api_ms?: number;
  num_turns: number;
  result: string;
  session_id: string;
  total_cost_usd?: number;
  usage?: UsageInfo;
  permission_denials: PermissionDenial[];
  uuid: string;
}

/** Result subtype indicating completion status */
export type ResultSubtype = "success" | "error" | "interrupted";

/** Permission denial information */
export interface PermissionDenial {
  tool_name: string;
  tool_use_id: string;
  tool_input: Record<string, unknown>;
}

// === Frontend Event Payloads ===

/** Event payload for agent:event */
export interface AgentEventPayload {
  agent_id: AgentId;
  event: ClaudeEvent;
}

/** Extended agent status for JSON mode */
export type AgentStatusExtended =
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

/** Event payload for agent:status-changed */
export interface StatusChangePayload {
  agent_id: AgentId;
  status: AgentStatusExtended;
  permission_denials?: PermissionDenial[];
}

/** Session statistics from result event */
export interface SessionStats {
  duration_ms: number;
  num_turns: number;
  total_cost_usd?: number;
  input_tokens: number;
  output_tokens: number;
}
