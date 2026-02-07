// src/components/git/FileItem.tsx
/**
 * FileItem — A single file row in the changes list.
 *
 * Shows status badge, file path, and action buttons (stage/unstage)
 * that appear on hover. Clicking the file opens the diff viewer.
 */

import type { FileStatus, FileSection } from "../../types/git";
import { getFileName, getFileDir } from "../../utils/gitHelpers";
import { FileStatusBadge } from "./FileStatusBadge";
import { useGitStore } from "../../stores/gitStore";

interface FileItemProps {
  filePath: string;
  status: FileStatus;
  section: FileSection;
  isSelected: boolean;
  onSelect: (filePath: string) => void;
  onStage?: (filePath: string) => void;
  onUnstage?: (filePath: string) => void;
}

export function FileItem({
  filePath,
  status,
  section,
  isSelected,
  onSelect,
  onStage,
  onUnstage,
}: FileItemProps) {
  const diffStats = useGitStore((s) => s.diffStats);
  const stats = diffStats[filePath];

  return (
    <div
      className={`group flex items-center gap-2 px-3 py-1 cursor-pointer hover:bg-[var(--bg-hover)] ${
        isSelected
          ? "bg-[var(--bg-hover)] border-l-2 border-[var(--accent-primary)]"
          : "border-l-2 border-transparent"
      }`}
      onClick={() => onSelect(filePath)}
    >
      <FileStatusBadge status={status} />

      <div className="flex-1 min-w-0 flex items-baseline gap-1">
        <span className="text-[12px] text-[var(--text-primary)] truncate">
          {getFileName(filePath)}
        </span>
        <span className="text-[10px] text-[var(--text-muted)] truncate">
          {getFileDir(filePath)}
        </span>
      </div>

      {stats && (stats.insertions > 0 || stats.deletions > 0) && (
        <div className="flex items-center gap-1 text-[10px] font-mono mr-1">
          {stats.insertions > 0 && (
            <span className="text-[var(--color-success)]">+{stats.insertions}</span>
          )}
          {stats.deletions > 0 && (
            <span className="text-[var(--color-error)]">-{stats.deletions}</span>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {section === "staged" && onUnstage && (
          <button
            className="w-[20px] h-[20px] flex items-center justify-center rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--color-warning)] hover:bg-[var(--bg-tertiary)]"
            onClick={(e) => {
              e.stopPropagation();
              Promise.resolve(onUnstage(filePath)).catch(() => {});
            }}
            title="Unstage"
          >
            −
          </button>
        )}
        {(section === "unstaged" || section === "untracked") && onStage && (
          <button
            className="w-[20px] h-[20px] flex items-center justify-center rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--color-success)] hover:bg-[var(--bg-tertiary)]"
            onClick={(e) => {
              e.stopPropagation();
              Promise.resolve(onStage(filePath)).catch(() => {});
            }}
            title="Stage"
          >
            +
          </button>
        )}
      </div>
    </div>
  );
}
