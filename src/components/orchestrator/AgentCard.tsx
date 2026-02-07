import type { AgentInfo } from "../../types/agent";
import { getStatusText, getStatusLabel, isActiveStatus } from "../../utils/agentStatus";
import { StatusBadge } from "./StatusBadge";

interface AgentCardProps {
  agent: AgentInfo;
  isActive?: boolean;
  highlight?: boolean;
  lastActivity?: string;
  onClick?: () => void;
  onStop?: () => void;
}

export function AgentCard({
  agent,
  isActive = false,
  highlight = false,
  lastActivity,
  onClick,
  onStop,
}: AgentCardProps) {
  const statusText = getStatusText(agent.status);
  const statusLabel = getStatusLabel(agent.status);
  const canStop = isActiveStatus(statusText) || statusText === "waiting_for_permission";

  const handleStop = (e: React.MouseEvent) => {
    e.stopPropagation();
    onStop?.();
  };

  return (
    <div
      onClick={onClick}
      className={`
        flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors border-l-2
        ${isActive
          ? "bg-[#1c1c1c] border-l-[#c9775a]"
          : highlight
            ? "bg-[#c9775a]/10 border-l-[#c9775a]"
            : "border-l-transparent hover:bg-[#1c1c1c]/50"
        }
      `}
    >
      <StatusBadge status={agent.status} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className={`text-sm truncate ${isActive ? "text-[#e0e0e0]" : "text-[#a0a0a0]"}`}>
            {agent.name}
          </span>
          {lastActivity && (
            <span className="text-[10px] text-[#606060] shrink-0">
              {lastActivity}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-1 mt-0.5">
          <span
            className="text-[10px]"
            style={{
              color: canStop || statusText === "waiting_for_permission"
                ? highlight ? "#c9775a" : "#a0a0a0"
                : "#606060",
            }}
          >
            {statusLabel}
          </span>
          {canStop && (
            <button
              onClick={handleStop}
              className="px-1.5 py-0.5 rounded text-[10px] font-medium text-[#c06060] bg-[#c06060]/10 hover:bg-[#c06060]/20 transition-colors shrink-0"
              title="Stop agent"
            >
              Stop
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
