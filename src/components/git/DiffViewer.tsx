// src/components/git/DiffViewer.tsx
/**
 * DiffViewer — Inline unified diff display.
 *
 * Parses unified diff text and renders with line numbers, color-coded
 * additions/deletions, and hunk headers. Uses the Tokyo Night theme colors.
 */

import { useMemo } from "react";
import { parseDiff, getFileName } from "../../utils/gitHelpers";
import { useGitStore } from "../../stores/gitStore";

interface DiffViewerProps {
  filePath: string;
}

export function DiffViewer({ filePath }: DiffViewerProps) {
  const diffs = useGitStore((s) => s.diffs);
  const diffLoading = useGitStore((s) => s.diffLoading);
  const diffText = diffs.get(filePath);

  const lines = useMemo(() => {
    if (!diffText) return [];
    return parseDiff(diffText);
  }, [diffText]);

  if (diffLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-[11px] text-[var(--text-muted)]">
        Loading diff...
      </div>
    );
  }

  if (!diffText) {
    return (
      <div className="flex items-center justify-center py-8 text-[11px] text-[var(--text-muted)]">
        Select a file to view diff
      </div>
    );
  }

  if (lines.length === 0 || diffText.trim() === "") {
    return (
      <div className="flex items-center justify-center py-8 text-[11px] text-[var(--text-muted)]">
        No changes to display
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full border-t border-[var(--border-color)]">
      {/* Diff header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
        <span className="text-[11px] text-[var(--text-secondary)] font-medium truncate">
          {getFileName(filePath)}
        </span>
      </div>

      {/* Diff body */}
      <div className="flex-1 overflow-x-auto overflow-y-auto font-mono text-[11px] leading-[18px]">
        {lines.map((line, idx) => {
          if (line.type === "header") return null;

          const bgClass =
            line.type === "addition"
              ? "bg-[rgba(90,154,80,0.1)]"
              : line.type === "deletion"
                ? "bg-[rgba(192,96,96,0.1)]"
                : line.type === "hunk"
                  ? "bg-[rgba(80,144,192,0.08)]"
                  : "";

          const textColor =
            line.type === "addition"
              ? "text-[var(--color-success)]"
              : line.type === "deletion"
                ? "text-[var(--color-error)]"
                : line.type === "hunk"
                  ? "text-[var(--color-info)]"
                  : "text-[var(--text-secondary)]";

          const prefix =
            line.type === "addition"
              ? "+"
              : line.type === "deletion"
                ? "-"
                : line.type === "hunk"
                  ? ""
                  : " ";

          return (
            <div key={idx} className={`flex ${bgClass} min-w-max`}>
              {/* Line numbers */}
              <div className="flex-shrink-0 w-[40px] text-right pr-2 text-[var(--text-muted)] select-none border-r border-[var(--border-subtle)]">
                {line.oldLineNum ?? ""}
              </div>
              <div className="flex-shrink-0 w-[40px] text-right pr-2 text-[var(--text-muted)] select-none border-r border-[var(--border-subtle)]">
                {line.newLineNum ?? ""}
              </div>
              {/* Content */}
              <div className={`flex-1 px-2 whitespace-pre ${textColor}`}>
                {line.type === "hunk"
                  ? line.content
                  : `${prefix}${line.content}`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
