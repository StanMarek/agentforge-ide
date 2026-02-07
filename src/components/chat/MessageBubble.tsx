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
      <div key={key} className="text-[#e0e0e0] text-sm whitespace-pre-wrap">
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
      {/* Avatar — rounded square, 26px, solid bg with letter */}
      <div
        className="w-[26px] h-[26px] rounded flex items-center justify-center shrink-0"
        style={{ backgroundColor: isAssistant ? "#c9775a" : "#5090c0" }}
      >
        <span className="text-xs font-semibold text-white">
          {isAssistant ? "C" : "U"}
        </span>
      </div>

      {/* Content */}
      <div className={`flex-1 max-w-[85%] ${isAssistant ? "" : "text-right"}`}>
        {isAssistant ? (
          <div className="bg-[#242424] border border-[#303030] rounded-lg px-3 py-2">
            {message.content.map((block, idx) =>
              renderContent(block, `${message.id}-${idx}`)
            )}
          </div>
        ) : (
          <div className="inline-block bg-[#1e3a50] rounded-lg px-3 py-2">
            {message.content.map((block, idx) =>
              renderContent(block, `${message.id}-${idx}`)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
