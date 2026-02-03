/**
 * Main application component with worktree-centric layout.
 *
 * Layout structure:
 * - Left sidebar: Project header, worktree list, actions
 * - Main area: Code review / Diff viewer
 *
 * Uses react-resizable-panels for smooth resizing with localStorage persistence.
 */

import { useEffect } from "react";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
import { useProjectStore } from "./stores/projectStore";
import { Sidebar } from "./components/Sidebar";
import { CodeReview } from "./components/CodeReview";

function App() {
  // Set up event listeners and check requirements on mount
  const setupEventListeners = useProjectStore(
    (state) => state.setupEventListeners
  );
  const cleanupEventListeners = useProjectStore(
    (state) => state.cleanupEventListeners
  );
  const checkRequirements = useProjectStore((state) => state.checkRequirements);
  const getProject = useProjectStore((state) => state.getProject);
  const lastError = useProjectStore((state) => state.lastError);
  const clearError = useProjectStore((state) => state.clearError);

  useEffect(() => {
    // Initialize
    const init = async () => {
      await setupEventListeners();
      await checkRequirements();
      await getProject(); // Restore project if any
    };
    init();

    // Cleanup on unmount
    return () => {
      cleanupEventListeners();
    };
  }, [setupEventListeners, cleanupEventListeners, checkRequirements, getProject]);

  return (
    <main className="h-screen w-screen bg-[#0f0f14] overflow-hidden">
      {/* Error toast */}
      {lastError && (
        <div className="fixed top-4 right-4 z-50 max-w-sm bg-[#1a1b26] border border-[#f7768e] rounded-lg shadow-lg overflow-hidden">
          <div className="flex items-start gap-3 p-3">
            <div className="shrink-0 mt-0.5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="#f7768e"
                className="w-4 h-4"
              >
                <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.75 3.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-1.5 0v-3.5zm.75 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#f7768e]">Error</p>
              <p className="text-xs text-[#a9b1d6] mt-1 break-words">
                {lastError}
              </p>
            </div>
            <button
              onClick={clearError}
              className="shrink-0 p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#c0caf5] transition-colors"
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
        {/* Sidebar */}
        <Panel
          id="sidebar"
          defaultSize={20}
          minSize={15}
          maxSize={35}
          order={1}
        >
          <Sidebar />
        </Panel>

        <PanelResizeHandle className="resize-handle-horizontal" />

        {/* Main content area */}
        <Panel id="main" order={2}>
          <CodeReview />
        </Panel>
      </PanelGroup>
    </main>
  );
}

export default App;
