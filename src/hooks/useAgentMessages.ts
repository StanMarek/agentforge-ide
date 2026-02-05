/**
 * Hook to get chat messages for an agent.
 *
 * Converts Claude events from the agentEvents store to displayable ChatMessage[].
 */

import { useMemo } from "react";
import { useAgentStore } from "../stores/agentStore";
import { convertEventsToMessages } from "../utils/eventConverter";
import type { ChatMessage } from "../types/messages";
import type { AgentId } from "../types/agent";

/** Stable empty array to avoid infinite re-renders from Zustand selectors */
const EMPTY_EVENTS: never[] = [];

/**
 * Hook to get chat messages for an agent.
 * Converts Claude events to displayable messages.
 */
export function useAgentMessages(agentId: AgentId | undefined): ChatMessage[] {
  const events = useAgentStore((state) =>
    agentId ? state.agentEvents.get(agentId) ?? EMPTY_EVENTS : EMPTY_EVENTS
  );

  return useMemo(() => convertEventsToMessages(events), [events]);
}
