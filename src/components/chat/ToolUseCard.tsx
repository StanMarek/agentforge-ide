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
    <div className="rounded-lg border border-[#303030] overflow-hidden my-2 bg-[#242424]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#1c1c1c] border-b border-[#303030]">
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-5 rounded flex items-center justify-center text-xs font-semibold text-white"
            style={{ backgroundColor: toolStyle.color }}
          >
            {toolStyle.icon}
          </span>
          <span
            className="font-medium text-sm"
            style={{ color: toolStyle.color }}
          >
            {tool.name}
          </span>
          {filePath && (
            <span className="text-xs text-[#606060] truncate max-w-[200px]">
              {filePath}
            </span>
          )}
        </div>
        <span
          className="text-xs px-2 py-0.5 rounded"
          style={{ color: statusStyle.color, backgroundColor: statusStyle.bgColor }}
        >
          {statusStyle.text}
        </span>
      </div>

      {/* Content preview */}
      {command && (
        <div className="px-3 py-2">
          <code className="text-xs text-[#a0a0a0] font-mono">{command}</code>
        </div>
      )}

      {/* Result (if completed successfully) */}
      {tool.result && tool.status === "completed" && !tool.isError && (
        <div className="border-t border-[#303030]">
          <CodeBlock code={tool.result.slice(0, 500)} maxHeight="100px" />
        </div>
      )}

      {/* Error display (mutually exclusive with success result) */}
      {tool.isError && tool.result && (
        <div className="px-3 py-2 bg-[#c06060]/10 text-[#c06060] text-xs">
          {tool.result.slice(0, 200)}
        </div>
      )}
    </div>
  );
}
