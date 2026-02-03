/**
 * OrchestratorPanel - Left sidebar for agent management.
 *
 * Features:
 * - Header with "Agents" title and "New Agent" button
 * - Scrollable list of all agents with:
 *   - Status indicator dot
 *   - Agent name
 *   - Visibility toggle (highlight when visible in grid)
 *   - Stop button
 * - Empty state message when no agents exist
 */

import { useAgentStore } from "../stores/agentStore";
import type { AgentId, AgentStatus } from "../types/agent";

export interface OrchestratorPanelProps {
  /** Optional CSS class for container */
  className?: string;
}

/** Status indicator colors (Tokyo Night theme) */
const STATUS_COLORS: Record<string, { color: string; glow?: boolean; pulse?: boolean }> = {
  running: { color: "#9ece6a", glow: true },
  busy: { color: "#7aa2f7", pulse: true },
  starting: { color: "#e0af68", pulse: true },
  stopped: { color: "#565f89" },
  idle: { color: "#565f89" },
  error: { color: "#f7768e" },
};

/** Get status display properties */
function getStatusProps(status: AgentStatus) {
  if (typeof status === "string") {
    return STATUS_COLORS[status] ?? STATUS_COLORS.stopped;
  }
  if ("error" in status) {
    return STATUS_COLORS.error;
  }
  return STATUS_COLORS.stopped;
}

/** Get status text for display */
function getStatusText(status: AgentStatus): string {
  if (typeof status === "string") {
    return status;
  }
  if ("error" in status) {
    return "error";
  }
  return "unknown";
}

/** Agent list item component */
function AgentListItem({
  agentId,
  name,
  status,
  isVisible,
}: {
  agentId: AgentId;
  name: string;
  status: AgentStatus;
  isVisible: boolean;
}) {
  const stopAgent = useAgentStore((state) => state.stopAgent);
  const toggleAgentVisibility = useAgentStore((state) => state.toggleAgentVisibility);

  const statusProps = getStatusProps(status);
  const statusText = getStatusText(status);
  const isStoppable = statusText === "running" || statusText === "busy" || statusText === "starting";

  const handleStop = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await stopAgent(agentId);
    } catch (err) {
      console.error(`[OrchestratorPanel] Failed to stop agent ${agentId}:`, err);
    }
  };

  const handleToggleVisibility = () => {
    toggleAgentVisibility(agentId);
  };

  return (
    <div
      onClick={handleToggleVisibility}
      className={`
        flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors
        ${isVisible ? "bg-[#24283b]" : "hover:bg-[#1f2335]"}
      `}
    >
      {/* Status indicator */}
      <div
        className="w-2 h-2 rounded-full shrink-0"
        style={{
          backgroundColor: statusProps.color,
          boxShadow: statusProps.glow ? `0 0 6px ${statusProps.color}` : undefined,
          animation: statusProps.pulse ? "pulse 2s ease-in-out infinite" : undefined,
        }}
        title={statusText}
      />

      {/* Agent name */}
      <span className={`flex-1 text-sm truncate ${isVisible ? "text-[#c0caf5]" : "text-[#a9b1d6]"}`}>
        {name}
      </span>

      {/* Visibility indicator */}
      <div
        className={`p-1 rounded transition-colors ${
          isVisible ? "text-[#7aa2f7]" : "text-[#565f89]"
        }`}
        title={isVisible ? "Visible in grid" : "Hidden from grid"}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 16 16"
          fill="currentColor"
          className="w-3.5 h-3.5"
        >
          {isVisible ? (
            // Eye open icon
            <path d="M8 3.5c-2.9 0-5.3 1.8-6.3 4.5 1 2.7 3.4 4.5 6.3 4.5s5.3-1.8 6.3-4.5c-1-2.7-3.4-4.5-6.3-4.5zm0 7.5a3 3 0 1 1 0-6 3 3 0 0 1 0 6z" />
          ) : (
            // Eye closed icon
            <path d="M2.22 2.22a.75.75 0 0 1 1.06 0l10.5 10.5a.75.75 0 1 1-1.06 1.06L2.22 3.28a.75.75 0 0 1 0-1.06zM4.5 6.56l1.15 1.15a3 3 0 0 0 3.64 3.64l1.15 1.15A7.46 7.46 0 0 1 8 13c-2.9 0-5.3-1.8-6.3-4.5.35-.95.88-1.8 1.55-2.49l.75-.95zM8 3c.73 0 1.43.1 2.1.29L8.96 4.43A7.46 7.46 0 0 0 8 4.5c-.73 0-1.43.1-2.1.29l1.15 1.15A3 3 0 0 1 11 9.03l1.55 1.55c.67-.69 1.2-1.54 1.55-2.49C13.1 5.42 10.7 3.62 7.8 3.62z" />
          )}
        </svg>
      </div>

      {/* Stop button */}
      {isStoppable && (
        <button
          onClick={handleStop}
          className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#f7768e] transition-colors"
          title="Stop agent"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="w-3.5 h-3.5"
          >
            <rect x="4" y="4" width="8" height="8" rx="1" />
          </svg>
        </button>
      )}
    </div>
  );
}

/**
 * Left sidebar for agent orchestration.
 */
export function OrchestratorPanel({ className = "" }: OrchestratorPanelProps) {
  const agents = useAgentStore((state) => state.agents);
  const visibleAgentIds = useAgentStore((state) => state.visibleAgentIds);
  const spawnAgent = useAgentStore((state) => state.spawnAgent);

  const agentList = Array.from(agents.values());
  const hasAgents = agentList.length > 0;

  const handleNewAgent = async () => {
    const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
    const name = `Agent-${timestamp}`;
    try {
      await spawnAgent(name, {
        working_dir: ".",
      });
    } catch (err) {
      console.error("[OrchestratorPanel] Failed to spawn agent:", err);
    }
  };

  return (
    <div className={`flex flex-col h-full bg-[#1a1b26] border-r border-[#3b4261] ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-[#3b4261] shrink-0">
        <h2 className="text-sm font-semibold text-[#c0caf5]">Agents</h2>
        <button
          onClick={handleNewAgent}
          className="px-2.5 py-1 text-xs font-medium bg-[#7aa2f7] text-[#1a1b26] rounded hover:bg-[#89b4fa] transition-colors"
        >
          + New
        </button>
      </div>

      {/* Agent list */}
      <div className="flex-1 overflow-y-auto">
        {hasAgents ? (
          <div className="py-1">
            {agentList.map((agent) => (
              <AgentListItem
                key={agent.id}
                agentId={agent.id}
                name={agent.name}
                status={agent.status}
                isVisible={visibleAgentIds.includes(agent.id)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full px-4 text-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="w-10 h-10 text-[#3b4261] mb-3"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 9h6" />
              <path d="M12 9v6" />
            </svg>
            <p className="text-sm text-[#565f89] mb-1">No agents yet</p>
            <p className="text-xs text-[#3b4261]">
              Click "+ New" to create an agent
            </p>
          </div>
        )}
      </div>

      {/* Pulse animation style */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

export default OrchestratorPanel;
