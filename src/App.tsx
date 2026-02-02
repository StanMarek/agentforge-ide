import { useTauriEvents } from "./hooks/useTauriEvents";
import { useAgentStore } from "./stores/agentStore";

function App() {
  // Set up Tauri event listeners on mount
  useTauriEvents();

  // Subscribe to agent store state
  const agents = useAgentStore((state) => state.agents);
  const outputBuffers = useAgentStore((state) => state.outputBuffers);
  const listenersActive = useAgentStore((state) => state.listenersActive);
  const initializationFailed = useAgentStore(
    (state) => state.initializationFailed
  );
  const lastError = useAgentStore((state) => state.lastError);
  const clearError = useAgentStore((state) => state.clearError);

  // Get agent count
  const agentCount = agents.size;
  const activeAgents = Array.from(agents.values()).filter(
    (a) => a.status === "running" || a.status === "busy"
  ).length;

  // Determine listener status display
  const getListenerStatus = () => {
    if (initializationFailed) {
      return { text: "Failed", className: "text-red-400" };
    }
    if (listenersActive) {
      return { text: "Active", className: "text-green-400" };
    }
    return { text: "Initializing...", className: "text-yellow-400" };
  };

  const listenerStatus = getListenerStatus();

  return (
    <main className="min-h-screen bg-zinc-900 text-zinc-100 flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold mb-4">AgentForge</h1>
      <p className="text-zinc-400 mb-8">
        High-performance IDE for orchestrating AI coding agents
      </p>

      {/* Error banner */}
      {lastError && (
        <div className="bg-red-900/50 border border-red-700 rounded-lg p-4 mb-6 w-full max-w-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-red-300">Error</p>
              <p className="text-xs text-red-400 mt-1">{lastError}</p>
            </div>
            <button
              onClick={clearError}
              className="text-red-400 hover:text-red-300 text-lg leading-none"
              aria-label="Dismiss error"
            >
              &times;
            </button>
          </div>
        </div>
      )}

      <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Event System Status</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-400">Event Listeners:</span>
            <span className={listenerStatus.className}>
              {listenerStatus.text}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Total Agents:</span>
            <span>{agentCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Active Agents:</span>
            <span>{activeAgents}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Output Buffers:</span>
            <span>{outputBuffers.size}</span>
          </div>
        </div>

        {agentCount > 0 && (
          <div className="mt-4 pt-4 border-t border-zinc-700">
            <h3 className="text-sm font-medium mb-2 text-zinc-300">Agents</h3>
            <ul className="space-y-1">
              {Array.from(agents.values()).map((agent) => (
                <li
                  key={agent.id}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="truncate max-w-[200px]">{agent.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      agent.status === "running"
                        ? "bg-green-500/20 text-green-400"
                        : agent.status === "stopped"
                          ? "bg-zinc-500/20 text-zinc-400"
                          : agent.status === "starting"
                            ? "bg-yellow-500/20 text-yellow-400"
                            : "bg-zinc-500/20 text-zinc-400"
                    }`}
                  >
                    {typeof agent.status === "string" ? agent.status : "error"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p className="mt-8 text-xs text-zinc-500">
        Events: agent:spawned, agent:output, agent:stopped, agent:restarted
      </p>
    </main>
  );
}

export default App;
