/**
 * Shared utilities for agent status display.
 *
 * Used by AgentPanel and OrchestratorPanel for consistent status rendering.
 */

import type { AgentStatus } from "../types/agent";

/** Status indicator display properties */
export interface StatusDisplayProps {
  /** Status indicator color (hex) */
  color: string;
  /** Whether to show glow effect */
  glow?: boolean;
  /** Whether to show pulse animation */
  pulse?: boolean;
}

/** Status indicator colors (Tokyo Night theme) */
export const STATUS_COLORS: Record<string, StatusDisplayProps> = {
  running: { color: "#9ece6a", glow: true },
  busy: { color: "#7aa2f7", pulse: true },
  working: { color: "#7aa2f7", pulse: true },
  starting: { color: "#e0af68", pulse: true },
  stopping: { color: "#e0af68", pulse: true },
  stopped: { color: "#565f89" },
  idle: { color: "#565f89" },
  error: { color: "#f7768e" },
  waiting_for_permission: { color: "#e0af68", glow: true, pulse: true },
  completed: { color: "#7aa2f7", glow: false, pulse: false },
};

/** Get status display properties for an agent status */
export function getStatusProps(status: AgentStatus): StatusDisplayProps {
  if (typeof status === "string") {
    return STATUS_COLORS[status] ?? STATUS_COLORS.stopped;
  }
  // Handle error variant { error: string }
  if ("error" in status) {
    return STATUS_COLORS.error;
  }
  return STATUS_COLORS.stopped;
}

/** Get status text for display */
export function getStatusText(status: AgentStatus): string {
  if (typeof status === "string") {
    return status;
  }
  if ("error" in status) {
    return "error";
  }
  return "unknown";
}
