/**
 * MessageList - Scrollable list of chat messages.
 *
 * Auto-scrolls to bottom on new messages and displays empty state
 * when no messages are present. Shows "Claude is working..." indicator
 * when agent is actively processing. Uses v3 warm muted palette.
 */

import { useEffect, useRef } from "react";
import type { ChatMessage } from "../../types/messages";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  messages: ChatMessage[];
  /** Whether the agent is actively working */
  isWorking?: boolean;
}

/** Animated dots for the working indicator */
function WorkingIndicator() {
  return (
    <div className="flex gap-3 items-start">
      {/* Claude avatar */}
      <div
        className="w-[26px] h-[26px] rounded-[4px] flex items-center justify-center shrink-0 text-[11px]"
        style={{ backgroundColor: "var(--accent-primary)" }}
      >
        <span className="font-semibold text-white">C</span>
      </div>
      {/* Working text with animated dots */}
      <div className="flex items-center gap-2 py-2">
        <div className="flex gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] animate-bounce" style={{ animationDelay: "0ms" }} />
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] animate-bounce" style={{ animationDelay: "150ms" }} />
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
        <span className="text-xs text-[var(--text-muted)]">Claude is working...</span>
      </div>
    </div>
  );
}

export function MessageList({ messages, isWorking = false }: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages or working state change
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, isWorking]);

  if (messages.length === 0 && !isWorking) {
    return (
      <div className="flex-1 flex items-center justify-center text-[var(--text-muted)]">
        <p className="text-sm">No messages yet. Agent is starting...</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto px-3.5 py-3.5 flex flex-col gap-3.5"
    >
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      {isWorking && <WorkingIndicator />}
    </div>
  );
}
