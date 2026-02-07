/**
 * Chat message types for the Chat UI.
 *
 * Defines the message structure used by ChatPanel to display
 * conversations with Claude agents.
 */

/** Tool execution status */
export type ToolStatus = "pending" | "running" | "completed" | "error";

/** Extended tool use with status tracking */
export interface ToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
  status: ToolStatus;
  result?: string;
  isError?: boolean;
}

/** Text content block */
export interface TextBlock {
  type: "text";
  text: string;
}

/** Message content (text or tool) */
export type MessageContent = TextBlock | ToolUseBlock;

/** Chat message role */
export type MessageRole = "user" | "assistant";

/** Chat message for display */
export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: MessageContent[];
  timestamp: number;
}
