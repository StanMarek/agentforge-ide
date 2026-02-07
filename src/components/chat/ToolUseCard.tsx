/**
 * ToolUseCard - Displays a tool use with status and results.
 *
 * Shows tool name, icon, input preview, status badge, and results
 * in a compact card format. Uses v3 warm muted palette.
 */

import type { ToolUseBlock } from "../../types/messages";
import { getToolStyle, getToolStatusStyle } from "../../utils/toolStyles";
import { CodeBlock } from "./CodeBlock";

interface ToolUseCardProps {
  tool: ToolUseBlock;
}

export function ToolUseCard({ tool }: ToolUseCardProps) {
  const toolStyle = getToolStyle(tool.name);
  const statusStyle = getToolStatusStyle(tool.status);

  // Extract display info from input
  const filePath = tool.input.file_path as string | undefined;
  const command = tool.input.command as string | undefined;

  return (
    <div className="rounded-[5px] border border-[var(--border-color)] overflow-hidden my-2 bg-[var(--bg-tertiary)]">
      {/* Header */}
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2">
          <span
            className="w-4 h-4 rounded-[3px] flex items-center justify-center text-[9px] font-semibold"
            style={{ backgroundColor: toolStyle.bgColor, color: toolStyle.color }}
          >
            {toolStyle.icon}
          </span>
          <span
            className="font-medium text-[11px]"
            style={{ color: toolStyle.color }}
          >
            {tool.name}
          </span>
          {filePath && (
            <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[200px]">
              {filePath}
            </span>
          )}
        </div>
        <span
          className="text-[10px] px-1.5 py-0.5 rounded"
          style={{ color: statusStyle.color, backgroundColor: statusStyle.bgColor }}
        >
          {statusStyle.text}
        </span>
      </div>

      {/* Content preview */}
      {command && (
        <div className="px-2.5 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
          {command}
        </div>
      )}

      {/* Result (if completed successfully) */}
      {tool.result && tool.status === "completed" && !tool.isError && (
        <div className="border-t border-[var(--border-color)]">
          <CodeBlock code={tool.result.slice(0, 500)} maxHeight="100px" />
        </div>
      )}

      {/* Error display (mutually exclusive with success result) */}
      {tool.isError && tool.result && (
        <div className="px-2.5 py-2 bg-[var(--color-error-muted)] text-[var(--color-error)] text-[11px]">
          {tool.result.slice(0, 200)}
        </div>
      )}
    </div>
  );
}
