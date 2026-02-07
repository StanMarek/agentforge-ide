/**
 * Shared utilities for agent status display.
 *
 * Used by AgentPanel and OrchestratorPanel for consistent status rendering.
 * Uses v3 warm muted palette.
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

/** Status indicator colors (v3 warm muted palette) */
export const STATUS_COLORS: Record<string, StatusDisplayProps> = {
  running: { color: "#5a9a50", glow: true },
  busy: { color: "#5090c0", pulse: true },
  working: { color: "#5090c0", pulse: true },
  starting: { color: "#c0b060", pulse: true },
  stopping: { color: "#c0b060", pulse: true },
  stopped: { color: "#606060" },
  idle: { color: "#606060" },
  error: { color: "#c06060" },
  waiting_for_permission: { color: "#c9775a", glow: true, pulse: true },
  completed: { color: "#5090c0", glow: false, pulse: false },
};

/** Human-readable status labels */
const STATUS_LABELS: Record<string, string> = {
  running: "Working",
  busy: "Working",
  working: "Working",
  starting: "Starting",
  stopping: "Stopping",
  stopped: "Stopped",
  idle: "Idle",
  error: "Error",
  waiting_for_permission: "Needs input",
  completed: "Completed",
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

/** Get status text for display (raw value) */
export function getStatusText(status: AgentStatus): string {
  if (typeof status === "string") {
    return status;
  }
  if ("error" in status) {
    return "error";
  }
  return "unknown";
}

/** Get human-readable status label */
export function getStatusLabel(status: AgentStatus): string {
  const text = getStatusText(status);
  return STATUS_LABELS[text] ?? "Unknown";
}

/** Check if a status text represents an actively working agent */
export function isActiveStatus(statusText: string): boolean {
  return (
    statusText === "running" ||
    statusText === "busy" ||
    statusText === "starting" ||
    statusText === "working"
  );
}

/** Status grouping categories for orchestrator sections */
export type StatusCategory = "needs_input" | "working" | "other";

/** Categorize an agent status for grouped display */
export function getStatusCategory(status: AgentStatus): StatusCategory {
  const text = getStatusText(status);
  if (text === "waiting_for_permission") return "needs_input";
  if (isActiveStatus(text) || text === "stopping") return "working";
  return "other";
}
