/**
 * AgentPanel - Agent view wrapper with header bar and view mode toggle.
 *
 * Displays an agent with a header showing:
 * - Status indicator (colored dot based on agent status)
 * - Agent name + status label
 * - View mode toggle (chat/terminal)
 * - Stop button (visible text button when running)
 * - Close button (removes from grid, keeps in sidebar)
 *
 * Uses v3 warm muted palette.
 */

import { useAgentStore } from "../stores/agentStore";
import { ChatPanel } from "./chat";
import { AgentTerminal } from "./AgentTerminal";
import { getStatusProps, getStatusText, getStatusLabel } from "../utils/agentStatus";
import type { AgentId } from "../types/agent";
import type { ViewMode } from "../stores/agentStore";

export interface AgentPanelProps {
  /** Agent ID to display */
  agentId: AgentId;
  /** Callback when close button is clicked */
  onClose?: () => void;
  /** Optional CSS class for container */
  className?: string;
}

/**
 * Agent view with header bar and chat/terminal toggle.
 */
export function AgentPanel({ agentId, onClose, className = "" }: AgentPanelProps) {
  const agent = useAgentStore((state) => state.agents.get(agentId));
  const stopAgent = useAgentStore((state) => state.stopAgent);
  const removeFromVisible = useAgentStore((state) => state.removeFromVisible);
  const viewMode = useAgentStore((state) => state.agentViewModes.get(agentId) ?? "chat");
  const setViewMode = useAgentStore((state) => state.setAgentViewMode);

  if (!agent) {
    return (
      <div className={`flex flex-col h-full bg-[#161616] ${className}`}>
        <div className="flex items-center justify-between px-3 py-2 bg-[#1c1c1c] border-b border-[#303030]">
          <span className="text-[#606060] text-sm">Agent not found</span>
        </div>
        <div className="flex-1 flex items-center justify-center text-[#606060]">
          <p>Agent data unavailable</p>
        </div>
      </div>
    );
  }

  const statusProps = getStatusProps(agent.status);
  const statusText = getStatusText(agent.status);
  const statusLabel = getStatusLabel(agent.status);
  const isStoppable = statusText === "running" || statusText === "busy" || statusText === "starting" || statusText === "working";

  const handleStop = async () => {
    try {
      await stopAgent(agentId);
    } catch {
      // Error is already set in agentStore.lastError
    }
  };

  const handleClose = () => {
    removeFromVisible(agentId);
    onClose?.();
  };

  const handleToggleViewMode = () => {
    const next: ViewMode = viewMode === "chat" ? "terminal" : "chat";
    setViewMode(agentId, next);
  };

  return (
    <div className={`flex flex-col h-full bg-[#161616] ${className}`}>
      {/* Header bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#1c1c1c] border-b border-[#303030] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {/* Status indicator */}
          <div
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor: statusProps.color,
              boxShadow: statusProps.glow ? `0 0 6px ${statusProps.color}` : undefined,
              animation: statusProps.pulse ? "pulse 2s ease-in-out infinite" : undefined,
            }}
          />
          {/* Agent name */}
          <span className="text-[#e0e0e0] text-sm font-medium truncate">
            {agent.name}
          </span>
          {/* Status label */}
          <span
            className="text-[11px] shrink-0"
            style={{ color: statusProps.color }}
          >
            {statusLabel}
          </span>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* View mode toggle */}
          <button
            onClick={handleToggleViewMode}
            className="px-2 py-1 rounded text-xs text-[#a0a0a0] hover:bg-[#2a2a2a] hover:text-[#e0e0e0] transition-colors"
            title={viewMode === "chat" ? "Switch to terminal" : "Switch to chat"}
          >
            {viewMode === "chat" ? ">_" : "Chat"}
          </button>
          {/* Stop button - visible text button */}
          {isStoppable && (
            <button
              onClick={handleStop}
              className="px-2.5 py-1 rounded text-xs font-medium text-[#c06060] hover:bg-[#c06060]/10 transition-colors"
            >
              Stop
            </button>
          )}
          {/* Close button */}
          <button
            onClick={handleClose}
            className="p-1 rounded hover:bg-[#2a2a2a] text-[#606060] hover:text-[#a0a0a0] transition-colors"
            title="Remove from grid"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M4.28 3.22a.75.75 0 0 0-1.06 1.06L6.94 8l-3.72 3.72a.75.75 0 1 0 1.06 1.06L8 9.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L9.06 8l3.72-3.72a.75.75 0 0 0-1.06-1.06L8 6.94 4.28 3.22Z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Content - Chat or Terminal based on view mode */}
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
