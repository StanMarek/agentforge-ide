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

import { Component, type ReactNode } from "react";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
import { useTauriEvents } from "./hooks/useTauriEvents";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useAgentStore } from "./stores/agentStore";
import { OrchestratorPanel } from "./components/OrchestratorPanel";
import { AgentTerminalGrid } from "./components/AgentTerminalGrid";
import { V3Shell } from "./components/v3/V3Shell";

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[AppErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
          <div className="max-w-xl w-full bg-[var(--bg-secondary)] border border-[var(--color-error)] rounded-lg p-4">
            <p className="text-sm font-semibold text-[var(--color-error)] mb-2">
              App Render Error
            </p>
            <p className="text-xs text-[var(--text-secondary)] mb-3">
              {this.state.error?.message ?? "Unknown error"}
            </p>
            <pre className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-tertiary)] rounded p-2 overflow-auto max-h-48">
              {this.state.error?.stack?.slice(0, 1000)}
            </pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  // Set up Tauri event listeners on mount
  useTauriEvents();

  // Register global keyboard shortcuts
  useKeyboardShortcuts();

  // Subscribe to agent store state
  const visibleAgentIds = useAgentStore((state) => state.visibleAgentIds);
  const lastError = useAgentStore((state) => state.lastError);
  const clearError = useAgentStore((state) => state.clearError);
  const uiMode = import.meta.env.VITE_UI_MODE;
  const useV3 = uiMode !== "legacy";

  return (
    <AppErrorBoundary>
      <main className="h-screen w-screen bg-[var(--bg-primary)] overflow-hidden">
        {/* Error toast */}
        {lastError && (
          <div className="fixed top-4 right-4 z-50 max-w-sm bg-[var(--bg-secondary)] border border-[var(--color-error)] rounded-lg shadow-lg overflow-hidden">
            <div className="flex items-start gap-3 p-3">
              <div className="shrink-0 mt-0.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="var(--color-error)"
                  className="w-4 h-4"
                >
                  <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.75 3.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-1.5 0v-3.5zm.75 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--color-error)]">
                  Error
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1 break-words">
                  {lastError}
                </p>
              </div>
              <button
                onClick={clearError}
                className="shrink-0 p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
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

        {useV3 ? (
          <V3Shell />
        ) : (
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
        )}
      </main>
    </AppErrorBoundary>
  );
}

export default App;
