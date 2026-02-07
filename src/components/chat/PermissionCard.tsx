/**
 * PermissionCard - Permission request card with approve/deny actions.
 *
 * Displays tool details and allows the user to approve or deny
 * permission for the agent to execute a tool. Uses v3 warm muted palette.
 */

import type { PermissionDenial } from "../../types/events";
import { getToolStyle } from "../../utils/toolStyles";

interface PermissionCardProps {
  denial: PermissionDenial;
  onApprove: () => void;
  onDeny: () => void;
}

export function PermissionCard({
  denial,
  onApprove,
  onDeny,
}: PermissionCardProps) {
  const toolStyle = getToolStyle(denial.tool_name);
  const command = denial.tool_input.command as string | undefined;
  const filePath = denial.tool_input.file_path as string | undefined;

  return (
    <div className="rounded-lg border-2 border-[#c9775a] overflow-hidden my-3 bg-[#161616]">
      {/* Header */}
      <div className="bg-[#c9775a]/10 px-4 py-3 border-b border-[#c9775a]/30">
        <div className="flex items-center gap-2">
          <span>🔐</span>
          <span className="text-[#c9775a] font-medium">Permission Required</span>
        </div>
        <p className="text-[#a0a0a0] text-sm mt-1">
          Allow {denial.tool_name} operation?
        </p>
      </div>

      {/* Details */}
      <div className="px-4 py-3 space-y-2">
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-5 rounded flex items-center justify-center text-xs font-semibold text-white"
            style={{ backgroundColor: toolStyle.color }}
          >
            {toolStyle.icon}
          </span>
          <span
            className="text-sm font-medium"
            style={{ color: toolStyle.color }}
          >
            {denial.tool_name}
          </span>
        </div>

        {command && (
          <div className="bg-[#1c1c1c] rounded p-2 font-mono text-xs text-[#a0a0a0] overflow-x-auto">
            {command}
          </div>
        )}

        {filePath && (
          <div className="text-xs text-[#606060]">
            Path: <span className="text-[#a0a0a0]">{filePath}</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-[#303030] flex gap-2 justify-end">
        <button
          onClick={onDeny}
          className="px-4 py-2 rounded bg-[#1c1c1c] text-[#a0a0a0] text-sm hover:bg-[#2a2a2a] transition-colors"
        >
          Deny
        </button>
        <button
          onClick={onApprove}
          className="px-4 py-2 rounded bg-[#5a9a50] text-white text-sm font-medium hover:bg-[#5a9a50]/90 transition-colors"
        >
          Approve
        </button>
      </div>
    </div>
  );
}
