// src/utils/gitHelpers.ts
/**
 * Utility functions for git status display.
 *
 * Provides color mappings, status labels, and diff parsing helpers
 * matching the Tokyo Night warm muted theme.
 */

/** File change status (duplicated from types/git.ts to avoid circular deps during parallel dev) */
type FileStatus = "added" | "modified" | "deleted" | "renamed" | "untracked";

/** Display properties for a file status */
export interface FileStatusStyle {
  letter: string;
  color: string;
  bgColor: string;
  label: string;
}

/** Map of file status to display properties */
export const FILE_STATUS_STYLES: Record<FileStatus, FileStatusStyle> = {
  added: {
    letter: "A",
    color: "var(--color-success)",
    bgColor: "var(--color-success-muted)",
    label: "Added",
  },
  modified: {
    letter: "M",
    color: "var(--color-warning)",
    bgColor: "var(--color-warning-muted)",
    label: "Modified",
  },
  deleted: {
    letter: "D",
    color: "var(--color-error)",
    bgColor: "var(--color-error-muted)",
    label: "Deleted",
  },
  renamed: {
    letter: "R",
    color: "var(--color-purple)",
    bgColor: "var(--color-purple-muted)",
    label: "Renamed",
  },
  untracked: {
    letter: "?",
    color: "var(--color-info)",
    bgColor: "var(--color-info-muted)",
    label: "Untracked",
  },
};

/**
 * Infer file status from the file path and its section.
 * The Rust backend returns plain file paths in staged/unstaged/untracked arrays.
 */
export function inferFileStatus(
  _filePath: string,
  section: "staged" | "unstaged" | "untracked"
): FileStatus {
  if (section === "untracked") return "untracked";
  return "modified";
}

/** Extract just the filename from a path */
export function getFileName(filePath: string): string {
  const parts = filePath.split("/");
  return parts[parts.length - 1];
}

/** Extract the directory from a path (everything before the filename) */
export function getFileDir(filePath: string): string {
  const lastSlash = filePath.lastIndexOf("/");
  if (lastSlash === -1) return "";
  return filePath.substring(0, lastSlash + 1);
}

/** Parsed diff line */
export interface DiffLine {
  type: "addition" | "deletion" | "context" | "hunk" | "header";
  content: string;
  oldLineNum: number | null;
  newLineNum: number | null;
}

/**
 * Parse a unified diff string into structured lines.
 */
export function parseDiff(diffText: string): DiffLine[] {
  const lines = diffText.split("\n");
  const result: DiffLine[] = [];
  let oldLine = 0;
  let newLine = 0;

  for (const line of lines) {
    if (line.startsWith("@@")) {
      const match = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (match) {
        oldLine = parseInt(match[1], 10);
        newLine = parseInt(match[2], 10);
      }
      result.push({ type: "hunk", content: line, oldLineNum: null, newLineNum: null });
    } else if (
      line.startsWith("+++") ||
      line.startsWith("---") ||
      line.startsWith("diff ") ||
      line.startsWith("index ")
    ) {
      result.push({ type: "header", content: line, oldLineNum: null, newLineNum: null });
    } else if (line.startsWith("+")) {
      result.push({
        type: "addition",
        content: line.slice(1),
        oldLineNum: null,
        newLineNum: newLine,
      });
      newLine++;
    } else if (line.startsWith("-")) {
      result.push({
        type: "deletion",
        content: line.slice(1),
        oldLineNum: oldLine,
        newLineNum: null,
      });
      oldLine++;
    } else {
      const content = line.startsWith(" ") ? line.slice(1) : line;
      if (line.length > 0 || result.length > 0) {
        result.push({ type: "context", content, oldLineNum: oldLine, newLineNum: newLine });
        oldLine++;
        newLine++;
      }
    }
  }

  return result;
}
