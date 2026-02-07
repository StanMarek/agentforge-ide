import { useMemo } from "react";
import { useAgentStore } from "../../stores/agentStore";
import { getStatusLabel, getStatusProps, getStatusText, isActiveStatus } from "../../utils/agentStatus";
import { ChatPanel } from "../chat";

export function MainChat() {
  const activeAgentId = useAgentStore((state) => state.activeAgentId);
  const agents = useAgentStore((state) => state.agents);
  const stopAgent = useAgentStore((state) => state.stopAgent);

  const activeAgent = useMemo(
    () => (activeAgentId ? agents.get(activeAgentId) : undefined),
    [agents, activeAgentId]
  );

  const statusProps = useMemo(
    () => (activeAgent ? getStatusProps(activeAgent.status) : null),
    [activeAgent]
  );
  const statusLabel = activeAgent ? getStatusLabel(activeAgent.status) : "";
  const statusText = activeAgent ? getStatusText(activeAgent.status) : "stopped";
  const isStoppable = isActiveStatus(statusText);
  const isWaiting = activeAgent?.status === "waiting_for_permission";
  const branchLabel = activeAgent
    ? `agent-${activeAgent.id.slice(0, 6)}`
    : "";

  const handleStop = () => {
    if (!activeAgentId) return;
    stopAgent(activeAgentId).catch((err) => {
      console.error("[MainChat] Failed to stop agent:", err);
    });
  };

  return (
    <section className="flex-1 flex flex-col bg-[var(--bg-chat)]">
      <div className="flex items-center justify-between px-4 py-2 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-[7px] h-[7px] rounded-full ${
              isWaiting ? "animate-pulse" : ""
            }`}
            style={{ backgroundColor: statusProps?.color ?? "var(--text-muted)" }}
          />
          <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
            {activeAgent ? activeAgent.name : "No active thread"}
          </span>
          {activeAgent && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] text-[10px] text-[var(--color-purple)]">
              {branchLabel}
            </span>
          )}
          {activeAgent && (
            <span className="text-[10px] text-[var(--text-muted)]">
              {statusLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button className="px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)] transition-colors no-drag">
            Diff
          </button>
          <button
            onClick={handleStop}
            disabled={!isStoppable}
            className="px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[11px] text-[var(--color-error)] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed no-drag"
          >
            Stop
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {activeAgentId ? (
          <ChatPanel agentId={activeAgentId} />
        ) : (
          <div className="h-full flex items-center justify-center text-[13px] text-[var(--text-muted)]">
            Select a thread to begin.
          </div>
        )}
      </div>
    </section>
  );
}

export default MainChat;
