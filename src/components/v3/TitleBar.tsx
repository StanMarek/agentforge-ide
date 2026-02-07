import { useMemo } from "react";
import { useAgentStore } from "../../stores/agentStore";
import { getStatusText } from "../../utils/agentStatus";

export function TitleBar() {
  const agentsMap = useAgentStore((state) => state.agents);
  const agents = useMemo(() => Array.from(agentsMap.values()), [agentsMap]);

  const runningCount = useMemo(
    () =>
      agents.filter((agent) => {
        const status = getStatusText(agent.status);
        return (
          status === "running" ||
          status === "busy" ||
          status === "starting" ||
          status === "working"
        );
      }).length,
    [agents]
  );

  const waitingCount = useMemo(
    () => agents.filter((agent) => agent.status === "waiting_for_permission").length,
    [agents]
  );

  return (
    <div className="titlebar-drag flex items-center justify-between px-4 py-2 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)] no-drag">
          <span className="w-5 h-5 rounded bg-[var(--accent-primary)] text-white text-[10px] flex items-center justify-center">
            A
          </span>
          <span>AgentForge</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-[var(--bg-tertiary)] rounded text-[11px] text-[var(--text-muted)]">
          <span>{agents.length} agents</span>
          {runningCount > 0 && (
            <span className="text-[var(--text-secondary)]">({runningCount} active)</span>
          )}
        </div>
        {waitingCount > 0 && (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-[var(--accent-primary-muted)] rounded text-[11px] text-[var(--accent-primary)]">
            <span>{waitingCount} needs input</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 text-[12px] font-mono text-[var(--text-muted)] no-drag">
        <div className="flex items-center gap-1 text-[var(--color-success)]">
          <span>+</span>
          <span>0</span>
        </div>
        <div className="flex items-center gap-1 text-[var(--color-error)]">
          <span>-</span>
          <span>0</span>
        </div>
      </div>
    </div>
  );
}

export default TitleBar;
