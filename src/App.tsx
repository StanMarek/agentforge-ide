/**
 * Main application component with resizable panel layout.
 *
 * Layout structure:
 * - Left sidebar: OrchestratorPanel (agent list & controls)
 * - Main area: AgentTerminalGrid (dynamic agent panel grid)
 *
 * Uses react-resizable-panels for smooth resizing with localStorage persistence.
 * Uses v3 warm muted palette.
 */

import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
import { useTauriEvents } from "./hooks/useTauriEvents";
import { useAgentStore } from "./stores/agentStore";
import { OrchestratorPanel } from "./components/OrchestratorPanel";
import { AgentTerminalGrid } from "./components/AgentTerminalGrid";

function App() {
  // Set up Tauri event listeners on mount
  useTauriEvents();

  // Subscribe to agent store state
  const visibleAgentIds = useAgentStore((state) => state.visibleAgentIds);
  const lastError = useAgentStore((state) => state.lastError);
  const clearError = useAgentStore((state) => state.clearError);

  return (
    <main className="h-screen w-screen bg-[#161616] overflow-hidden">
      {/* Error toast */}
      {lastError && (
        <div className="fixed top-4 right-4 z-50 max-w-sm bg-[#1c1c1c] border border-[#c06060] rounded-lg shadow-lg overflow-hidden">
          <div className="flex items-start gap-3 p-3">
            <div className="shrink-0 mt-0.5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="#c06060"
                className="w-4 h-4"
              >
                <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.75 3.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-1.5 0v-3.5zm.75 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#c06060]">Error</p>
              <p className="text-xs text-[#a0a0a0] mt-1 break-words">{lastError}</p>
            </div>
            <button
              onClick={clearError}
              className="shrink-0 p-1 rounded hover:bg-[#2a2a2a] text-[#606060] hover:text-[#a0a0a0] transition-colors"
              aria-label="Dismiss error"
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
      )}

      {/* Main panel layout */}
      <PanelGroup direction="horizontal" autoSaveId="agentforge-main">
        {/* Orchestrator sidebar */}
        <Panel
          id="orchestrator"
          defaultSize={20}
          minSize={15}
          maxSize={30}
          order={1}
        >
          <OrchestratorPanel />
        </Panel>

        <PanelResizeHandle className="resize-handle-horizontal" />

        {/* Terminal grid area */}
        <Panel id="terminals" order={2}>
          <AgentTerminalGrid agentIds={visibleAgentIds} />
        </Panel>
      </PanelGroup>
    </main>
  );
}

export default App;
