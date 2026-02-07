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

/** Sent user message for interleaving into chat */
export interface SentMessage {
  text: string;
  timestamp: number;
}

/**
 * Converts Claude events to chat messages.
 * Groups content by assistant message ID and tracks tool results.
 * Interleaves sent user messages between assistant responses.
 */
export function convertEventsToMessages(
  events: ClaudeEvent[],
  sentMessages: SentMessage[] = []
): ChatMessage[] {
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
  // Deduplicate by message.id — streaming emits multiple events with the same id,
  // each with progressively more content. Keep the latest version.
  const messageMap = new Map<string, ChatMessage>();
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
        // Use existing index if we've seen this message before, otherwise assign new one
        const existing = messageMap.get(assistantEvent.message.id);
        messageMap.set(assistantEvent.message.id, {
          id: assistantEvent.message.id,
          role: "assistant",
          content,
          timestamp: existing?.timestamp ?? messageIndex++,
        });
      }
    }
  }

  const assistantMessages = Array.from(messageMap.values());

  // Interleave user sent messages between assistant messages.
  // Each user message goes before the next assistant message after the first one,
  // since the 1st assistant message is the initial response before any user input.
  if (sentMessages.length === 0) {
    return assistantMessages;
  }

  const result: ChatMessage[] = [];
  let userIdx = 0;

  for (let i = 0; i < assistantMessages.length; i++) {
    // Insert user message before 2nd, 3rd, ... assistant messages
    if (i > 0 && userIdx < sentMessages.length) {
      result.push({
        id: `user-${userIdx}`,
        role: "user",
        content: [{ type: "text", text: sentMessages[userIdx].text }],
        timestamp: sentMessages[userIdx].timestamp,
      });
      userIdx++;
    }
    result.push(assistantMessages[i]);
  }

  // Append any remaining user messages at the end (sent but no response yet)
  while (userIdx < sentMessages.length) {
    result.push({
      id: `user-${userIdx}`,
      role: "user",
      content: [{ type: "text", text: sentMessages[userIdx].text }],
      timestamp: sentMessages[userIdx].timestamp,
    });
    userIdx++;
  }

  return result;
}
