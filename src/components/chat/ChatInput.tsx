/**
 * ChatInput - Text input for sending messages to an agent.
 *
 * Features auto-resize textarea and keyboard shortcuts (Enter to send,
 * Shift+Enter for newline). Uses v3 warm muted palette.
 */

import { useState, useRef, useCallback } from "react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  attention?: boolean;
}

export function ChatInput({
  onSend,
  disabled = false,
  placeholder = "Type a message...",
  attention = false,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (trimmed && !disabled) {
      onSend(trimmed);
      setValue("");
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    // Auto-resize
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
  };

  return (
    <div
      className={`px-3.5 py-2.5 ${
        attention
          ? "border-t-2 border-[var(--accent-primary)] bg-gradient-to-b from-[var(--accent-primary-muted)] to-[var(--bg-secondary)]"
          : "border-t border-[var(--border-color)] bg-[var(--bg-secondary)]"
      }`}
    >
      <div className="flex gap-2 items-end">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder}
          rows={1}
          className="flex-1 min-h-[38px] bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[6px] px-3 py-2 text-[13px] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-50 disabled:cursor-not-allowed"
        />
        <button
          onClick={handleSubmit}
          disabled={disabled || !value.trim()}
          className="w-[38px] h-[38px] bg-[var(--accent-primary)] text-white rounded-[6px] text-[14px] font-semibold hover:bg-[var(--accent-primary-light)] disabled:bg-[var(--bg-tertiary)] disabled:text-[var(--text-muted)] disabled:cursor-not-allowed transition-colors"
        >
          ^
        </button>
      </div>
    </div>
  );
}
