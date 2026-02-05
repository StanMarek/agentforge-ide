/**
 * AgentPanel - Terminal wrapper with header bar for agent management.
 *
 * Displays an agent terminal with a header showing:
 * - Status indicator (colored dot based on agent status)
 * - Agent name
 * - Stop button (visible when running/busy/starting)
 * - Close button (removes from grid, keeps in sidebar)
 */

import { useAgentStore } from "../stores/agentStore";
import { AgentTerminal } from "./AgentTerminal";
import { ChatPanel } from "./chat";
import { getStatusProps, getStatusText } from "../utils/agentStatus";
import type { AgentId } from "../types/agent";

export interface AgentPanelProps {
  /** Agent ID to display */
  agentId: AgentId;
  /** Callback when close button is clicked */
  onClose?: () => void;
  /** Optional CSS class for container */
  className?: string;
}

/**
 * Terminal panel with header bar for agent management.
 */
export function AgentPanel({ agentId, onClose, className = "" }: AgentPanelProps) {
  const agent = useAgentStore((state) => state.agents.get(agentId));
  const stopAgent = useAgentStore((state) => state.stopAgent);
  const removeFromVisible = useAgentStore((state) => state.removeFromVisible);
  const viewMode = useAgentStore((state) => state.agentViewModes.get(agentId) ?? "terminal");
  const setAgentViewMode = useAgentStore((state) => state.setAgentViewMode);

  if (!agent) {
    return (
      <div className={`flex flex-col h-full bg-[#1a1b26] ${className}`}>
        <div className="flex items-center justify-between px-3 py-2 bg-[#24283b] border-b border-[#3b4261]">
          <span className="text-[#565f89] text-sm">Agent not found</span>
        </div>
        <div className="flex-1 flex items-center justify-center text-[#565f89]">
          <p>Agent data unavailable</p>
        </div>
      </div>
    );
  }

  const statusProps = getStatusProps(agent.status);
  const statusText = getStatusText(agent.status);
  const isStoppable = statusText === "running" || statusText === "busy" || statusText === "starting";

  const handleStop = () => {
    // Let errors propagate to store's lastError handling (displays error toast)
    stopAgent(agentId);
  };

  const handleClose = () => {
    removeFromVisible(agentId);
    onClose?.();
  };

  return (
    <div className={`flex flex-col h-full bg-[#1a1b26] ${className}`}>
      {/* Header bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#24283b] border-b border-[#3b4261] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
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
          <span className="text-[#c0caf5] text-sm font-medium truncate">
            {agent.name}
          </span>
        </div>

        {/* View mode toggle (per-agent) */}
        <div className="flex items-center gap-1 mx-2 border border-[#3b4261] rounded overflow-hidden">
          <button
            onClick={() => setAgentViewMode(agentId, "terminal")}
            className={`px-2 py-0.5 text-xs transition-colors ${
              viewMode === "terminal"
                ? "bg-[#3b4261] text-[#c0caf5]"
                : "text-[#565f89] hover:text-[#a9b1d6]"
            }`}
          >
            Terminal
          </button>
          <button
            onClick={() => setAgentViewMode(agentId, "chat")}
            className={`px-2 py-0.5 text-xs transition-colors ${
              viewMode === "chat"
                ? "bg-[#3b4261] text-[#c0caf5]"
                : "text-[#565f89] hover:text-[#a9b1d6]"
            }`}
          >
            Chat
          </button>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Stop button */}
          {isStoppable && (
            <button
              onClick={handleStop}
              className="p-1 rounded hover:bg-[#3b4261] text-[#a9b1d6] hover:text-[#f7768e] transition-colors"
              title="Stop agent"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="w-4 h-4"
              >
                <rect x="3" y="3" width="10" height="10" rx="1" />
              </svg>
            </button>
          )}
          {/* Close button */}
          <button
            onClick={handleClose}
            className="p-1 rounded hover:bg-[#3b4261] text-[#a9b1d6] hover:text-[#c0caf5] transition-colors"
            title="Remove from grid"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path d="M4.28 3.22a.75.75 0 0 0-1.06 1.06L6.94 8l-3.72 3.72a.75.75 0 1 0 1.06 1.06L8 9.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L9.06 8l3.72-3.72a.75.75 0 0 0-1.06-1.06L8 6.94 4.28 3.22Z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Content - Terminal or Chat based on viewMode */}
      <div className="flex-1 min-h-0">
        {viewMode === "chat" ? (
          <ChatPanel agentId={agentId} />
        ) : (
          <AgentTerminal agentId={agentId} />
        )}
      </div>
    </div>
  );
}

export default AgentPanel;
