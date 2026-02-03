/**
 * Project and worktree types matching backend Rust definitions.
 * @see src-tauri/src/state.rs
 * @see src-tauri/src/commands/project_commands.rs
 * @see src-tauri/src/commands/workspace_commands.rs
 */

/** UUID string type for identifiers */
export type ProjectId = string;
export type WorktreeId = string;
export type AgentId = string;

/** Project info from backend */
export interface ProjectInfo {
  id: ProjectId;
  name: string;
  root_path: string;
  default_branch: string;
}

/** Worktree status enum matching Rust WorktreeStatus */
export type WorktreeStatus =
  | "idle"
  | "agent_running"
  | "has_changes"
  | "ready_to_merge";

/** Worktree info from backend */
export interface WorktreeInfo {
  id: WorktreeId;
  name: string;
  path: string;
  branch: string;
  base_branch: string;
  status: WorktreeStatus;
  agent_id: AgentId | null;
  task: string | null;
  created_at: string;
}

/** Agent status matching Rust AgentStatus enum */
export type AgentStatus =
  | "idle"
  | "starting"
  | "running"
  | "stopping"
  | "stopped"
  | { error: string };

/** Agent info from list_agents */
export interface AgentInfo {
  id: AgentId;
  name: string;
  status: AgentStatus;
  worktree_id: WorktreeId | null;
}

/** Requirements status from check_requirements */
export interface RequirementsStatus {
  ghostty_available: boolean;
  claude_available: boolean;
}

/** Git status info */
export interface GitStatus {
  branch: string | null;
  is_clean: boolean;
  staged: string[];
  unstaged: string[];
  untracked: string[];
}

/** Event payload for agent:spawned */
export interface AgentSpawnedPayload {
  agent_id: AgentId;
  name: string;
  worktree_id: WorktreeId | null;
}

/** Event payload for agent:stopped */
export interface AgentStoppedPayload {
  agent_id: AgentId;
}
