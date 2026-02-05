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

/**
 * Hook to get chat messages for an agent.
 * Converts Claude events to displayable messages.
 */
export function useAgentMessages(agentId: AgentId | undefined): ChatMessage[] {
  const events = useAgentStore((state) =>
    agentId ? state.agentEvents.get(agentId) ?? [] : []
  );

  return useMemo(() => convertEventsToMessages(events), [events]);
}
