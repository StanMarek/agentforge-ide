// src/components/git/ChangeSection.tsx
/**
 * ChangeSection — Collapsible group of files (Staged / Changes / Untracked).
 *
 * Shows a colored header with file count and a bulk action button.
 * Files are listed below when expanded.
 */

import { useState } from "react";
import type { FileSection } from "../../types/git";
import { FileItem } from "./FileItem";
import { inferFileStatus } from "../../utils/gitHelpers";

interface ChangeSectionProps {
  section: FileSection;
  files: string[];
  selectedFile: string | null;
  onSelectFile: (filePath: string) => void;
  onStage?: (filePath: string) => void;
  onUnstage?: (filePath: string) => void;
  onBulkAction?: () => void;
  bulkActionLabel?: string;
}

const SECTION_CONFIG: Record<FileSection, { label: string; color: string }> = {
  staged: { label: "Staged Changes", color: "var(--color-success)" },
  unstaged: { label: "Changes", color: "var(--color-warning)" },
  untracked: { label: "Untracked", color: "var(--color-info)" },
};

export function ChangeSection({
  section,
  files,
  selectedFile,
  onSelectFile,
  onStage,
  onUnstage,
  onBulkAction,
  bulkActionLabel,
}: ChangeSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const config = SECTION_CONFIG[section];

  if (files.length === 0) return null;

  return (
    <div className="mb-1">
      <div
        className="group flex items-center justify-between px-3 py-1.5 cursor-pointer hover:bg-[var(--bg-hover)]"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-[var(--text-muted)]">
            {collapsed ? "\u25B6" : "\u25BC"}
          </span>
          <span
            className="text-[11px] font-medium"
            style={{ color: config.color }}
          >
            {config.label}
          </span>
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-full"
            style={{
              color: config.color,
              backgroundColor: `color-mix(in srgb, ${config.color} 15%, transparent)`,
            }}
          >
            {files.length}
          </span>
        </div>

        {onBulkAction && bulkActionLabel && (
          <button
            className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              Promise.resolve(onBulkAction()).catch(() => {});
            }}
          >
            {bulkActionLabel}
          </button>
        )}
      </div>

      {!collapsed && (
        <div>
          {files.map((filePath) => (
            <FileItem
              key={filePath}
              filePath={filePath}
              status={inferFileStatus(filePath, section)}
              section={section}
              isSelected={selectedFile === filePath}
              onSelect={onSelectFile}
              onStage={onStage}
              onUnstage={onUnstage}
            />
          ))}
        </div>
      )}
    </div>
  );
}
