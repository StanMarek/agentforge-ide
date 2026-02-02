import { useTauriEvents } from "./hooks/useTauriEvents";
import { useAgentStore } from "./stores/agentStore";

function App() {
  // Set up Tauri event listeners on mount
  useTauriEvents();

  // Subscribe to agent store state
  const agents = useAgentStore((state) => state.agents);
  const outputBuffers = useAgentStore((state) => state.outputBuffers);

  // Get agent count
  const agentCount = agents.size;
  const activeAgents = Array.from(agents.values()).filter(
    (a) => a.status === "running" || a.status === "busy"
  ).length;

  return (
    <main className="min-h-screen bg-zinc-900 text-zinc-100 flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold mb-4">AgentForge</h1>
      <p className="text-zinc-400 mb-8">
        High-performance IDE for orchestrating AI coding agents
      </p>

      <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Event System Status</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-400">Event Listeners:</span>
            <span className="text-green-400">Active</span>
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
