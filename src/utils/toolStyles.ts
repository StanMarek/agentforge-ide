/**
 * Tool styling utilities for the Chat UI.
 *
 * Provides consistent icons, colors, and status badges for tool use cards.
 * Uses warm muted palette from v3 mockup.
 */

import type { ToolStatus } from "../types/messages";

/** Tool icon and color mapping */
export interface ToolStyleInfo {
  icon: string;
  color: string;
  bgColor: string;
}

const toolStyles: Record<string, ToolStyleInfo> = {
  Read: { icon: "R", color: "var(--color-info)", bgColor: "var(--color-info-muted)" },
  Write: { icon: "W", color: "var(--color-success)", bgColor: "var(--color-success-muted)" },
  Edit: { icon: "E", color: "var(--color-warning)", bgColor: "var(--color-warning-muted)" },
  Bash: { icon: "\u26A1", color: "var(--color-purple)", bgColor: "var(--color-purple-muted)" },
  Grep: { icon: "G", color: "var(--color-info)", bgColor: "var(--color-info-muted)" },
  Glob: { icon: "F", color: "var(--color-info)", bgColor: "var(--color-info-muted)" },
  Task: { icon: "T", color: "var(--accent-primary)", bgColor: "var(--accent-primary-muted)" },
};

const defaultStyle: ToolStyleInfo = {
  icon: "\u2699",
  color: "var(--text-secondary)",
  bgColor: "var(--bg-tertiary)",
};

/** Get style info for a tool by name */
export function getToolStyle(toolName: string): ToolStyleInfo {
  return toolStyles[toolName] ?? defaultStyle;
}

/** Status badge styling */
export interface StatusBadgeStyle {
  text: string;
  color: string;
  bgColor: string;
}

/** Get status badge style for a tool status */
export function getToolStatusStyle(status: ToolStatus): StatusBadgeStyle {
  switch (status) {
    case "pending":
      return {
        text: "Pending",
        color: "var(--text-muted)",
        bgColor: "var(--bg-elevated)",
      };
    case "running":
      return {
        text: "Running",
        color: "var(--color-info)",
        bgColor: "var(--color-info-muted)",
      };
    case "completed":
      return {
        text: "\u2713 Done",
        color: "var(--color-success)",
        bgColor: "var(--color-success-muted)",
      };
    case "error":
      return {
        text: "Error",
        color: "var(--color-error)",
        bgColor: "var(--color-error-muted)",
      };
  }
}
