/**
 * Event-to-message converter for the Chat UI.
 *
 * Converts Claude events from the agentEvents store to ChatMessage[]
 * for display in the ChatPanel.
 */

import type {
  ClaudeEvent,
  AssistantEvent,
  UserEvent,
} from "../types/events";
import type {
  ChatMessage,
  MessageContent,
  ToolUseBlock,
  ToolStatus,
} from "../types/messages";

/**
 * Converts Claude events to chat messages.
 * Groups content by assistant message ID and tracks tool results.
 */
export function convertEventsToMessages(events: ClaudeEvent[]): ChatMessage[] {
  const messages: ChatMessage[] = [];
  const toolStatusMap = new Map<
    string,
    { status: ToolStatus; result?: string; isError?: boolean }
  >();

  // First pass: collect tool results from user events
  for (const event of events) {
    if (event.type === "user") {
      const userEvent = event as UserEvent;
      for (const block of userEvent.message.content) {
        if (block.type === "tool_result") {
          toolStatusMap.set(block.tool_use_id, {
            status: block.is_error ? "error" : "completed",
            result: block.content,
            isError: block.is_error,
          });
        }
      }
    }
  }

  // Second pass: build messages from assistant events
  // Use event index as stable timestamp to avoid re-render issues
  let messageIndex = 0;
  for (const event of events) {
    if (event.type === "assistant") {
      const assistantEvent = event as AssistantEvent;
      const content: MessageContent[] = [];

      for (const block of assistantEvent.message.content) {
        if (block.type === "text") {
          content.push({ type: "text", text: block.text });
        } else if (block.type === "tool_use") {
          const toolInfo = toolStatusMap.get(block.id);
          const toolBlock: ToolUseBlock = {
            type: "tool_use",
            id: block.id,
            name: block.name,
            input: block.input,
            status: toolInfo?.status ?? "pending",
            result: toolInfo?.result,
            isError: toolInfo?.isError,
          };
          content.push(toolBlock);
        }
      }

      if (content.length > 0) {
        messages.push({
          id: assistantEvent.message.id,
          role: "assistant",
          content,
          timestamp: messageIndex++, // Stable index-based ordering
        });
      }
    }
  }

  return messages;
}
