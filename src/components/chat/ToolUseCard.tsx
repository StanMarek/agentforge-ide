/**
 * ToolUseCard - Displays a tool use with status and results.
 *
 * Shows tool name, icon, input preview, status badge, and results
 * in a compact card format.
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
    <div
      className="rounded-lg border border-[#3b4261] overflow-hidden my-2"
      style={{ backgroundColor: toolStyle.bgColor }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#3b4261]">
        <div className="flex items-center gap-2">
          <span>{toolStyle.icon}</span>
          <span
            className="font-medium text-sm"
            style={{ color: toolStyle.color }}
          >
            {tool.name}
          </span>
          {filePath && (
            <span className="text-xs text-[#565f89] truncate max-w-[200px]">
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
          <code className="text-xs text-[#a9b1d6] font-mono">{command}</code>
        </div>
      )}

      {/* Result (if completed successfully) */}
      {tool.result && tool.status === "completed" && !tool.isError && (
        <div className="border-t border-[#3b4261]">
          <CodeBlock code={tool.result.slice(0, 500)} maxHeight="100px" />
        </div>
      )}

      {/* Error display (mutually exclusive with success result) */}
      {tool.isError && tool.result && (
        <div className="px-3 py-2 bg-[#f7768e]/10 text-[#f7768e] text-xs">
          {tool.result.slice(0, 200)}
        </div>
      )}
    </div>
  );
}
