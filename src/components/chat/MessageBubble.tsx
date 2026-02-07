/**
 * MessageBubble - Displays a single chat message.
 *
 * Renders text content and tool use cards with appropriate styling
 * based on message role (user/assistant).
 */

import type { ChatMessage, MessageContent } from "../../types/messages";
import { ToolUseCard } from "./ToolUseCard";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface MessageBubbleProps {
  message: ChatMessage;
}

function renderContent(content: MessageContent, key: string, isAssistant: boolean) {
  if (content.type === "text") {
    // Render assistant messages as markdown, user messages as plain text
    if (isAssistant) {
      return <MarkdownRenderer key={key} content={content.text} />;
    }
    return (
      <div
        key={key}
        className="text-[13px] leading-[1.5] text-[var(--text-primary)] whitespace-pre-wrap"
      >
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
    <div
      className={`flex gap-2.5 max-w-[85%] ${
        isAssistant ? "self-start" : "self-end flex-row-reverse"
      }`}
    >
      {/* Avatar — rounded square, 26px, solid bg with letter */}
      <div
        className="w-[26px] h-[26px] rounded-[4px] flex items-center justify-center shrink-0 text-[11px]"
        style={{
          backgroundColor: isAssistant
            ? "var(--accent-primary)"
            : "var(--color-info)",
        }}
      >
        <span className="font-semibold text-white">
          {isAssistant ? "C" : "U"}
        </span>
      </div>

      {/* Content */}
      <div className={`flex-1 ${isAssistant ? "" : "text-right"}`}>
        {isAssistant ? (
          <div className="bg-[var(--assistant-bubble)] border border-[var(--border-color)] rounded-[6px] rounded-bl-[2px] px-3 py-2.5">
            {message.content.map((block, idx) =>
              renderContent(block, `${message.id}-${idx}`, true)
            )}
          </div>
        ) : (
          <div className="inline-block bg-[var(--user-bubble)] rounded-[6px] rounded-br-[2px] px-3 py-2.5">
            {message.content.map((block, idx) =>
              renderContent(block, `${message.id}-${idx}`, false)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
