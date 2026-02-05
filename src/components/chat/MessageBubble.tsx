/**
 * MessageBubble - Displays a single chat message.
 *
 * Renders text content and tool use cards with appropriate styling
 * based on message role (user/assistant).
 */

import type { ChatMessage, MessageContent } from "../../types/messages";
import { ToolUseCard } from "./ToolUseCard";

interface MessageBubbleProps {
  message: ChatMessage;
}

function renderContent(content: MessageContent, key: string) {
  if (content.type === "text") {
    return (
      <div key={key} className="text-[#c0caf5] text-sm whitespace-pre-wrap">
        {content.text}
      </div>
    );
  }

  if (content.type === "tool_use") {
    return <ToolUseCard key={key} tool={content} />;
  }

  return null;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isAssistant = message.role === "assistant";

  return (
    <div className={`flex gap-3 ${isAssistant ? "" : "flex-row-reverse"}`}>
      {/* Avatar */}
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
          isAssistant ? "bg-[#bb9af7]/20" : "bg-[#7aa2f7]/20"
        }`}
      >
        <span className="text-sm">{isAssistant ? "🤖" : "👤"}</span>
      </div>

      {/* Content */}
      <div className={`flex-1 max-w-[85%] ${isAssistant ? "" : "text-right"}`}>
        {message.content.map((block, idx) =>
          renderContent(block, `${message.id}-${idx}`)
        )}
      </div>
    </div>
  );
}
