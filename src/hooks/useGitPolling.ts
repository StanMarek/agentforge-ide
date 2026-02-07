// src/hooks/useGitPolling.ts
/**
 * Hook that auto-refreshes git status on an interval.
 *
 * Polls every `intervalMs` milliseconds (default 5000).
 * Only polls when a repoPath is set in the git store.
 */

import { useEffect, useRef } from "react";
import { useGitStore } from "../stores/gitStore";

const DEFAULT_INTERVAL_MS = 5000;

export function useGitPolling(intervalMs: number = DEFAULT_INTERVAL_MS) {
  const repoPath = useGitStore((s) => s.repoPath);
  const refreshStatus = useGitStore((s) => s.refreshStatus);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!repoPath) return;

    // Initial fetch
    refreshStatus();

    // Set up polling
    intervalRef.current = setInterval(() => {
      refreshStatus();
    }, intervalMs);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [repoPath, intervalMs, refreshStatus]);
}
