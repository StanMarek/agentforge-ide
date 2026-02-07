import { useMemo } from "react";
import { useAgentStore } from "../../stores/agentStore";
import { buildThreadItems } from "../../utils/agentThreads";

export function LeftSidebar() {
  const agents = useAgentStore((state) => state.agents);
  const activeAgentId = useAgentStore((state) => state.activeAgentId);
  const setActiveAgentId = useAgentStore((state) => state.setActiveAgentId);
  const sentMessages = useAgentStore((state) => state.sentMessages);
  const agentEvents = useAgentStore((state) => state.agentEvents);
  const spawnAgent = useAgentStore((state) => state.spawnAgent);

  const threads = useMemo(
    () =>
      buildThreadItems({
        agents,
        activeAgentId,
        sentMessages,
        agentEvents,
      }),
    [agents, activeAgentId, sentMessages, agentEvents]
  );

  // Split threads into waiting and other (single pass)
  const { waitingThreads, otherThreads } = useMemo(() => {
    const waiting: typeof threads = [];
    const other: typeof threads = [];
    for (const t of threads) {
      (t.isWaitingForInput ? waiting : other).push(t);
    }
    return { waitingThreads: waiting, otherThreads: other };
  }, [threads]);

  const handleSpawn = () => {
    const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
    const name = `Agent-${timestamp}`;
    spawnAgent(name, {
      working_dir: ".",
      model: "sonnet",
    }).catch((err) => {
      console.error("[LeftSidebar] Failed to spawn agent:", err);
    });
  };

  const renderThreadButton = (thread: (typeof threads)[number]) => (
    <button
      key={thread.id}
      onClick={() => setActiveAgentId(thread.id)}
      className={`w-full text-left px-3 py-2 rounded border-l-2 transition-colors no-drag ${
        thread.isActive
          ? "bg-[var(--bg-secondary)] border-l-[var(--accent-primary)]"
          : thread.isWaitingForInput
            ? "bg-[var(--accent-primary-muted)] border-l-[var(--accent-primary)]"
            : "border-l-transparent hover:bg-[var(--bg-secondary)]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor: thread.statusColor,
              animation: thread.statusPulse
                ? "pulse 2s ease-in-out infinite"
                : undefined,
            }}
          />
          <div className="min-w-0">
            <div
              className={`text-[13px] truncate ${
                thread.isActive
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {thread.name}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {thread.statusLabel}
            </div>
          </div>
        </div>
        <div className="text-[10px] text-[var(--text-muted)] shrink-0">
          {thread.lastActivityLabel}
        </div>
      </div>
    </button>
  );

  return (
    <aside className="w-[260px] flex flex-col bg-[var(--bg-primary)] border-r border-[var(--border-color)]">
      <div className="px-2 py-2 border-b border-[var(--border-color)]">
        <button
          onClick={handleSpawn}
          className="w-full flex items-center gap-2 px-3 py-2 rounded bg-[var(--bg-tertiary)] text-[var(--text-secondary)] text-[13px] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors no-drag"
        >
          <span className="text-[var(--accent-primary)]">+</span>
          <span>New thread</span>
        </button>
        <div className="mt-2 space-y-1">
          {[
            { label: "Automations", icon: "A" },
            { label: "Skills", icon: "S" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2 px-3 py-2 rounded text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            >
              <span className="text-[11px] opacity-70">{item.icon}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Needs Input pinned section */}
        {waitingThreads.length > 0 && (
          <>
            <div className="flex items-center gap-2 px-3 py-2 text-[10px] uppercase tracking-wide bg-[var(--accent-primary-muted)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
              <span className="font-medium text-[var(--accent-primary)]">
                Needs Input
              </span>
              <span className="text-[var(--text-muted)]">({waitingThreads.length})</span>
            </div>
            <div className="space-y-1 px-1">
              {waitingThreads.map(renderThreadButton)}
            </div>
          </>
        )}

        {/* All other threads */}
        <div className="flex items-center justify-between px-3 py-2 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
          <span>Threads</span>
          <span>{otherThreads.length}</span>
        </div>

        <div className="space-y-1 px-1">
          {threads.length === 0 && (
            <div className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
              No threads yet
            </div>
          )}
          {otherThreads.map(renderThreadButton)}
        </div>
      </div>
    </aside>
  );
}

export default LeftSidebar;
