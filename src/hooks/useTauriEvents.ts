/**
 * React hook for managing Tauri event subscriptions.
 *
 * Sets up and tears down event listeners for agent lifecycle events.
 * Should be called once at the app root level.
 */

import { useEffect, useRef } from "react";
import { useAgentStore } from "../stores/agentStore";

/**
 * Hook to set up Tauri event listeners for agent operations.
 * Manages subscription lifecycle automatically with React effects.
 *
 * @example
 * ```tsx
 * function App() {
 *   useTauriEvents();
 *   // Events are now being listened to
 *   return <div>...</div>;
 * }
 * ```
 */
export function useTauriEvents(): void {
  const setupEventListeners = useAgentStore(
    (state) => state.setupEventListeners
  );
  const cleanupEventListeners = useAgentStore(
    (state) => state.cleanupEventListeners
  );
  const refreshAgents = useAgentStore((state) => state.refreshAgents);

  // Use ref to track initialization to handle StrictMode double-mount
  const initializedRef = useRef(false);

  useEffect(() => {
    // Skip if already initialized (StrictMode protection)
    if (initializedRef.current) {
      return;
    }

    let mounted = true;

    async function init() {
      try {
        // Set up event listeners first
        await setupEventListeners();

        // Then fetch initial agent state
        if (mounted) {
          await refreshAgents();
        }

        console.log("[useTauriEvents] Initialized");
      } catch (err) {
        console.error("[useTauriEvents] Failed to initialize:", err);
      }
    }

    initializedRef.current = true;
    init();

    return () => {
      mounted = false;
      cleanupEventListeners();
      initializedRef.current = false;
      console.log("[useTauriEvents] Cleaned up");
    };
  }, [setupEventListeners, cleanupEventListeners, refreshAgents]);
}

export default useTauriEvents;
