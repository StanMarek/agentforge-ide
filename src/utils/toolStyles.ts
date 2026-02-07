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
  Read: { icon: "R", color: "#5090c0", bgColor: "#242424" },
  Write: { icon: "W", color: "#5a9a50", bgColor: "#242424" },
  Edit: { icon: "E", color: "#c0b060", bgColor: "#242424" },
  Bash: { icon: "\u26A1", color: "#a080b0", bgColor: "#242424" },
  Grep: { icon: "G", color: "#5090c0", bgColor: "#242424" },
  Glob: { icon: "F", color: "#5090c0", bgColor: "#242424" },
  Task: { icon: "T", color: "#c9775a", bgColor: "#242424" },
};

const defaultStyle: ToolStyleInfo = {
  icon: "\u2699",
  color: "#a0a0a0",
  bgColor: "#242424",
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
        color: "#606060",
        bgColor: "rgba(96, 96, 96, 0.2)",
      };
    case "running":
      return {
        text: "Running",
        color: "#5090c0",
        bgColor: "rgba(80, 144, 192, 0.2)",
      };
    case "completed":
      return {
        text: "\u2713 Done",
        color: "#5a9a50",
        bgColor: "rgba(90, 154, 80, 0.2)",
      };
    case "error":
      return {
        text: "Error",
        color: "#c06060",
        bgColor: "rgba(192, 96, 96, 0.2)",
      };
  }
}
