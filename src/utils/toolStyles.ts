/**
 * Tool styling utilities for the Chat UI.
 *
 * Provides consistent icons, colors, and status badges for tool use cards.
 */

import type { ToolStatus } from "../types/messages";

/** Tool icon and color mapping */
export interface ToolStyleInfo {
  icon: string;
  color: string;
  bgColor: string;
}

const toolStyles: Record<string, ToolStyleInfo> = {
  Read: { icon: "📖", color: "#7aa2f7", bgColor: "rgba(122, 162, 247, 0.1)" },
  Write: { icon: "✏️", color: "#9ece6a", bgColor: "rgba(158, 206, 106, 0.1)" },
  Edit: { icon: "📝", color: "#e0af68", bgColor: "rgba(224, 175, 104, 0.1)" },
  Bash: { icon: "⚡", color: "#bb9af7", bgColor: "rgba(187, 154, 247, 0.1)" },
  Grep: { icon: "🔍", color: "#7dcfff", bgColor: "rgba(125, 207, 255, 0.1)" },
  Glob: { icon: "📁", color: "#7dcfff", bgColor: "rgba(125, 207, 255, 0.1)" },
  Task: { icon: "🤖", color: "#ff9e64", bgColor: "rgba(255, 158, 100, 0.1)" },
};

const defaultStyle: ToolStyleInfo = {
  icon: "🔧",
  color: "#a9b1d6",
  bgColor: "rgba(169, 177, 214, 0.1)",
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
        color: "#565f89",
        bgColor: "rgba(86, 95, 137, 0.2)",
      };
    case "running":
      return {
        text: "Running",
        color: "#7dcfff",
        bgColor: "rgba(125, 207, 255, 0.2)",
      };
    case "completed":
      return {
        text: "Done",
        color: "#9ece6a",
        bgColor: "rgba(158, 206, 106, 0.2)",
      };
    case "error":
      return {
        text: "Error",
        color: "#f7768e",
        bgColor: "rgba(247, 118, 142, 0.2)",
      };
  }
}
