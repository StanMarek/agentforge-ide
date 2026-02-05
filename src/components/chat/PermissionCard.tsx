/**
 * PermissionCard - Permission request card with approve/deny actions.
 *
 * Displays tool details and allows the user to approve or deny
 * permission for the agent to execute a tool.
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
    <div className="rounded-lg border-2 border-[#e0af68] overflow-hidden my-3 bg-[#1a1b26]">
      {/* Header */}
      <div className="bg-[#e0af68]/10 px-4 py-3 border-b border-[#e0af68]/30">
        <div className="flex items-center gap-2">
          <span>🔐</span>
          <span className="text-[#e0af68] font-medium">Permission Required</span>
        </div>
        <p className="text-[#a9b1d6] text-sm mt-1">
          Allow {denial.tool_name} operation?
        </p>
      </div>

      {/* Details */}
      <div className="px-4 py-3 space-y-2">
        <div className="flex items-center gap-2">
          <span>{toolStyle.icon}</span>
          <span
            className="text-sm font-medium"
            style={{ color: toolStyle.color }}
          >
            {denial.tool_name}
          </span>
        </div>

        {command && (
          <div className="bg-[#24283b] rounded p-2 font-mono text-xs text-[#a9b1d6] overflow-x-auto">
            {command}
          </div>
        )}

        {filePath && (
          <div className="text-xs text-[#565f89]">
            Path: <span className="text-[#a9b1d6]">{filePath}</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-[#3b4261] flex gap-2 justify-end">
        <button
          onClick={onDeny}
          className="px-4 py-2 rounded bg-[#24283b] text-[#a9b1d6] text-sm hover:bg-[#3b4261] transition-colors"
        >
          Deny
        </button>
        <button
          onClick={onApprove}
          className="px-4 py-2 rounded bg-[#9ece6a] text-[#1a1b26] text-sm font-medium hover:bg-[#9ece6a]/90 transition-colors"
        >
          Approve
        </button>
      </div>
    </div>
  );
}
