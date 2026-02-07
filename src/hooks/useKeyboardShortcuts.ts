import { useEffect, useRef } from "react";
import { useAgentStore } from "../stores/agentStore";

/**
 * Global keyboard shortcuts for agent navigation.
 *
 * - Cmd+1..9: switch to agent at index N-1
 * - Cmd+J: cycle to next agent needing input
 * - Cmd+Shift+N: spawn new agent with default config
 */
export function useKeyboardShortcuts() {
  const lastWaitingIndexRef = useRef(-1);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Skip when focus is on form elements or editable regions
      const target = e.target as HTMLElement;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (target?.isContentEditable) return;

      // Skip key repeats
      if (e.repeat) return;

      // Only handle Cmd (Meta) shortcuts
      if (!e.metaKey) return;

      const store = useAgentStore.getState();
      // Sort by name for deterministic Cmd+1-9 ordering
      const agentList = Array.from(store.agents.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      // Cmd+Shift+N: spawn new agent
      if (e.shiftKey && e.key === "N") {
        e.preventDefault();
        const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
        store.spawnAgent(`Agent-${timestamp}`, {
          working_dir: ".",
          model: "sonnet",
        }).catch((err) => {
          console.error("[useKeyboardShortcuts] Failed to spawn agent:", err);
        });
        return;
      }

      // Cmd+J: cycle to next agent needing input
      if (!e.shiftKey && e.key === "j") {
        e.preventDefault();
        const waiting = store.getAgentsWaitingForPermission();
        if (waiting.length === 0) {
          lastWaitingIndexRef.current = -1;
          return;
        }

        // Reset if index is past the end of the list
        if (lastWaitingIndexRef.current >= waiting.length) {
          lastWaitingIndexRef.current = -1;
        }

        const nextIndex = (lastWaitingIndexRef.current + 1) % waiting.length;
        lastWaitingIndexRef.current = nextIndex;

        const agent = waiting[nextIndex];
        store.setActiveAgentId(agent.id);
        store.addToVisible(agent.id);
        return;
      }

      // Cmd+1..9: switch to agent at index
      if (!e.shiftKey && e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        const index = parseInt(e.key, 10) - 1;
        if (index < agentList.length) {
          const agent = agentList[index];
          store.setActiveAgentId(agent.id);
          store.addToVisible(agent.id);
        }
        return;
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);
}
