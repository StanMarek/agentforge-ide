/**
 * MessageList - Scrollable list of chat messages.
 *
 * Auto-scrolls to bottom on new messages and displays empty state
 * when no messages are present.
 */

import { useEffect, useRef } from "react";
import type { ChatMessage } from "../../types/messages";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  messages: ChatMessage[];
}

export function MessageList({ messages }: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages or message content updates
  // Using messages reference directly to catch tool result updates
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-[#565f89]">
        <p className="text-sm">No messages yet. Agent is starting...</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
    >
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
    </div>
  );
}
