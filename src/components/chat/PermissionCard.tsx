/**
 * PermissionCard - Permission request card with approve/deny actions.
 *
 * Displays tool details and allows the user to approve or deny
 * permission for the agent to execute a tool. Uses v3 warm muted palette.
 */

import type { PermissionDenial } from "../../types/events";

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
  const command = typeof denial.tool_input.command === "string" ? denial.tool_input.command : undefined;
  const filePath = typeof denial.tool_input.file_path === "string" ? denial.tool_input.file_path : undefined;

  return (
    <div className="rounded-[6px] border border-[var(--accent-primary)] overflow-hidden my-3 bg-[var(--bg-tertiary)]">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2.5 bg-[var(--accent-primary-muted)] border-b border-[var(--accent-primary)]">
        <div className="w-[22px] h-[22px] rounded-[4px] bg-[var(--accent-primary)] text-white text-[11px] flex items-center justify-center">
          !
        </div>
        <span className="text-[12px] font-semibold text-[var(--accent-primary)]">
          Permission Required
        </span>
      </div>

      {/* Details */}
      <div className="px-3 py-3">
        <div className="text-[12px] text-[var(--text-secondary)] mb-2 leading-[1.5]">
          Allow <span className="text-[var(--text-primary)]">{denial.tool_name}</span> operation?
        </div>

        <div className="bg-[var(--bg-primary)] rounded px-2.5 py-2 text-[11px] font-mono mb-3">
          {command ? (
            <div className="flex gap-2">
              <span className="text-[var(--text-muted)] w-[64px]">Command:</span>
              <span className="text-[var(--color-cyan)]">{command}</span>
            </div>
          ) : (
            <div className="flex gap-2">
              <span className="text-[var(--text-muted)] w-[64px]">Tool:</span>
              <span className="text-[var(--color-cyan)]">{denial.tool_name}</span>
            </div>
          )}
          {filePath && (
            <div className="flex gap-2 mt-1">
              <span className="text-[var(--text-muted)] w-[64px]">Path:</span>
              <span className="text-[var(--color-cyan)]">{filePath}</span>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="px-3 py-2 border-t border-[var(--border-color)] flex gap-2">
        <button
          onClick={onDeny}
          className="flex-1 px-3 py-2 rounded bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-[11px] border border-[var(--border-color)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
        >
          Deny
        </button>
        <button
          onClick={onApprove}
          className="flex-1 px-3 py-2 rounded bg-[var(--color-success)] text-white text-[11px] font-medium hover:opacity-90 transition-colors"
        >
          Approve
        </button>
      </div>
    </div>
  );
}
