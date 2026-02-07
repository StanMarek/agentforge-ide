/**
 * Thread view-model helpers for v3 shell.
 *
 * Derives thread metadata from existing agent state and messages.
 */

import type { AgentId, AgentInfo } from "../types/agent";
import type { ClaudeEvent } from "../types/events";
import type { SentMessage } from "./eventConverter";
import { getStatusLabel, getStatusProps } from "./agentStatus";

export interface ThreadItemViewModel {
  id: AgentId;
  name: string;
  statusLabel: string;
  statusColor: string;
  statusPulse: boolean;
  isWaitingForInput: boolean;
  lastActivityLabel: string;
  isActive: boolean;
}

interface BuildThreadItemsOptions {
  agents: Map<AgentId, AgentInfo>;
  activeAgentId: AgentId | null;
  sentMessages: Map<AgentId, SentMessage[]>;
  agentEvents: Map<AgentId, ClaudeEvent[]>;
  now?: number;
}

function formatRelativeTime(timestamp: number | null, now: number): string {
  if (timestamp === null) return "-";
  const diff = Math.max(0, now - timestamp);
  if (diff < 60_000) return "now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return `${Math.floor(diff / 86_400_000)}d`;
}

function getLastActivityTimestamp(
  agentId: AgentId,
  sentMessages: Map<AgentId, SentMessage[]>,
  agentEvents: Map<AgentId, ClaudeEvent[]>,
  now: number
): number | null {
  const sent = sentMessages.get(agentId);
  if (sent && sent.length > 0) {
    return sent[sent.length - 1].timestamp;
  }
  const events = agentEvents.get(agentId);
  if (events && events.length > 0) {
    // Use the last event's timestamp if available, otherwise approximate with now
    const lastEvent = events[events.length - 1];
    if (lastEvent && "timestamp" in lastEvent && typeof lastEvent.timestamp === "number") {
      return lastEvent.timestamp;
    }
    return now;
  }
  return null;
}

export function buildThreadItems({
  agents,
  activeAgentId,
  sentMessages,
  agentEvents,
  now = Date.now(),
}: BuildThreadItemsOptions): ThreadItemViewModel[] {
  return Array.from(agents.values()).map((agent) => {
    const statusLabel = getStatusLabel(agent.status);
    const statusProps = getStatusProps(agent.status);
    const lastActivity = getLastActivityTimestamp(
      agent.id,
      sentMessages,
      agentEvents,
      now
    );

    return {
      id: agent.id,
      name: agent.name,
      statusLabel,
      statusColor: statusProps.color,
      statusPulse: Boolean(statusProps.pulse),
      isWaitingForInput: statusLabel.toLowerCase().includes("input"),
      lastActivityLabel: formatRelativeTime(lastActivity, now),
      isActive: agent.id === activeAgentId,
    };
  });
}
