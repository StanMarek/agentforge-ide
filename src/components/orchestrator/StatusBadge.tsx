import type { AgentStatus } from "../../types/agent";
import { getStatusProps, getStatusText } from "../../utils/agentStatus";

/** Statuses that show a spinner animation */
const ANIMATED_STATUSES = new Set(["running", "busy", "working", "starting", "stopping"]);

interface StatusBadgeProps {
  status: AgentStatus;
  size?: number;
}

/** SVG icon paths per status category */
function StatusIcon({ statusText, size }: { statusText: string; size: number }) {
  const iconSize = size * 0.55;
  const offset = (size - iconSize) / 2;

  if (ANIMATED_STATUSES.has(statusText)) {
    return (
      <svg
        x={offset}
        y={offset}
        width={iconSize}
        height={iconSize}
        viewBox="0 0 16 16"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M8 2a6 6 0 0 1 6 6" />
        <path d="M8 14a6 6 0 0 1-6-6" />
      </svg>
    );
  }

  switch (statusText) {
    case "waiting_for_permission":
      return (
        <svg
          x={offset}
          y={offset}
          width={iconSize}
          height={iconSize}
          viewBox="0 0 16 16"
          fill="none"
          stroke="white"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <circle cx="8" cy="8" r="6" />
          <line x1="8" y1="5" x2="8" y2="9" />
          <circle cx="8" cy="11.5" r="0.5" fill="white" />
        </svg>
      );
    case "completed":
      return (
        <svg
          x={offset}
          y={offset}
          width={iconSize}
          height={iconSize}
          viewBox="0 0 16 16"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="3,8 7,12 13,4" />
        </svg>
      );
    case "stopped":
    case "idle":
      return (
        <svg
          x={offset}
          y={offset}
          width={iconSize}
          height={iconSize}
          viewBox="0 0 16 16"
          fill="white"
        >
          <rect x="3" y="3" width="10" height="10" rx="1.5" />
        </svg>
      );
    case "error":
      return (
        <svg
          x={offset}
          y={offset}
          width={iconSize}
          height={iconSize}
          viewBox="0 0 16 16"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <line x1="4" y1="4" x2="12" y2="12" />
          <line x1="12" y1="4" x2="4" y2="12" />
        </svg>
      );
    default:
      return null;
  }
}

export function StatusBadge({ status, size = 20 }: StatusBadgeProps) {
  const props = getStatusProps(status);
  const statusText = getStatusText(status);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0"
      style={ANIMATED_STATUSES.has(statusText) ? { animation: "spin 2s linear infinite" } : undefined}
    >
      <rect
        width={size}
        height={size}
        rx={4}
        fill={props.color}
        opacity={0.85}
      />
      <StatusIcon statusText={statusText} size={size} />
    </svg>
  );
}
