/**
 * React hook for subscribing to agent output streams.
 *
 * Provides a convenient way for terminal components to receive
 * real-time output data from agents.
 */

import { useEffect, useRef } from "react";
import { useAgentStore } from "../stores/agentStore";
import type { AgentId } from "../types/agent";

/**
 * Hook to subscribe to output from a specific agent.
 *
 * @param agentId - The agent to subscribe to
 * @param onOutput - Callback invoked when new output is received
 *
 * @example
 * ```tsx
 * function Terminal({ agentId }: { agentId: string }) {
 *   const termRef = useRef<Terminal>(null);
 *
 *   useAgentOutput(agentId, (data) => {
 *     termRef.current?.write(data);
 *   });
 *
 *   return <div ref={termRef} />;
 * }
 * ```
 */
export function useAgentOutput(
  agentId: AgentId | undefined,
  onOutput: (data: Uint8Array) => void
): void {
  const subscribeToOutput = useAgentStore((state) => state.subscribeToOutput);

  // Use ref to keep callback stable across renders
  const callbackRef = useRef(onOutput);
  callbackRef.current = onOutput;

  useEffect(() => {
    if (!agentId) {
      return;
    }

    // Subscribe using the ref to avoid re-subscribing on callback changes
    const unsubscribe = subscribeToOutput(agentId, (data) => {
      callbackRef.current(data);
    });

    return unsubscribe;
  }, [agentId, subscribeToOutput]);
}

/**
 * Hook to get the full output buffer for an agent.
 *
 * @param agentId - The agent to get output buffer for
 * @returns The output buffer as Uint8Array, or undefined if not available
 */
export function useAgentOutputBuffer(
  agentId: AgentId | undefined
): Uint8Array | undefined {
  const getOutputBuffer = useAgentStore((state) => state.getOutputBuffer);

  if (!agentId) {
    return undefined;
  }

  return getOutputBuffer(agentId);
}

export default useAgentOutput;
