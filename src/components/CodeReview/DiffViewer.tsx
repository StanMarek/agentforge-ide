/**
 * DiffViewer - Displays git diff with file tree and staging controls.
 */

import { useState, useEffect, useCallback } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { invoke } from "@tauri-apps/api/core";
import { useProjectStore } from "../../stores/projectStore";
import { DiffFileTree } from "./DiffFileTree";
import { CommitPanel } from "./CommitPanel";

/** Parse diff content into separate file diffs */
function parseDiffByFile(diffContent: string): Map<string, string> {
  const fileDiffs = new Map<string, string>();
  const lines = diffContent.split("\n");
  let currentFile: string | null = null;
  let currentDiff: string[] = [];

  for (const line of lines) {
    // Match diff header: diff --git a/path b/path
    const diffMatch = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (diffMatch) {
      // Save previous file's diff
      if (currentFile !== null) {
        fileDiffs.set(currentFile, currentDiff.join("\n"));
      }
      currentFile = diffMatch[2]; // Use b/ path as file path
      currentDiff = [line];
    } else if (currentFile !== null) {
      currentDiff.push(line);
    }
  }

  // Save last file's diff
  if (currentFile !== null) {
    fileDiffs.set(currentFile, currentDiff.join("\n"));
  }

  return fileDiffs;
}

/** Render a single line of diff with appropriate styling */
function DiffLine({ line, lineNumber }: { line: string; lineNumber: number }) {
  let bgClass = "";
  let textClass = "text-[#a9b1d6]";

  if (line.startsWith("+") && !line.startsWith("+++")) {
    bgClass = "bg-[#9ece6a]/10";
    textClass = "text-[#9ece6a]";
  } else if (line.startsWith("-") && !line.startsWith("---")) {
    bgClass = "bg-[#f7768e]/10";
    textClass = "text-[#f7768e]";
  } else if (line.startsWith("@@")) {
    textClass = "text-[#7aa2f7]";
  } else if (
    line.startsWith("diff") ||
    line.startsWith("index") ||
    line.startsWith("---") ||
    line.startsWith("+++")
  ) {
    textClass = "text-[#565f89]";
  }

  return (
    <div className={`flex ${bgClass}`}>
      <span className="w-10 shrink-0 text-right pr-2 text-[#3b4261] select-none">
        {lineNumber}
      </span>
      <span className={`${textClass} whitespace-pre-wrap break-all flex-1`}>
        {line || " "}
      </span>
    </div>
  );
}

export function DiffViewer() {
  const selectedWorktreeId = useProjectStore((state) => state.selectedWorktreeId);
  const gitStatus = useProjectStore((state) => state.gitStatus);
  const worktrees = useProjectStore((state) => state.worktrees);
  const refreshGitStatus = useProjectStore((state) => state.refreshGitStatus);

  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [diffContent, setDiffContent] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  // Get the current worktree path
  const worktree = selectedWorktreeId ? worktrees.get(selectedWorktreeId) : null;

  // Fetch diff content when selection changes
  const fetchDiff = useCallback(async () => {
    if (!worktree) {
      setDiffContent("");
      return;
    }

    setIsLoading(true);
    try {
      const diff = await invoke<string>("git_diff", {
        path: worktree.path,
        filePath: selectedFile,
      });
      setDiffContent(diff);
    } catch (err) {
      console.error("Failed to fetch diff:", err);
      setDiffContent("");
    } finally {
      setIsLoading(false);
    }
  }, [worktree, selectedFile]);

  useEffect(() => {
    fetchDiff();
  }, [fetchDiff]);

  // Refresh git status periodically when a worktree is selected
  useEffect(() => {
    if (!selectedWorktreeId) return;

    // Refresh immediately
    refreshGitStatus(selectedWorktreeId);

    // Set up polling (every 5 seconds)
    const interval = setInterval(() => {
      refreshGitStatus(selectedWorktreeId);
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedWorktreeId, refreshGitStatus]);

  // Re-fetch diff when git status changes (files staged/unstaged)
  useEffect(() => {
    if (gitStatus) {
      fetchDiff();
    }
  }, [gitStatus, fetchDiff]);

  // Empty state: no worktree selected
  if (!selectedWorktreeId || !worktree) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-8">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="w-16 h-16 text-[#3b4261] mb-4"
        >
          <path d="M9 12h6m-6-4h3m-6 8a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h6l4 4v8a3 3 0 0 1-3 3H6z" />
        </svg>
        <h2 className="text-xl font-semibold text-[#565f89] mb-2">
          Select a Worktree
        </h2>
        <p className="text-[#3b4261] max-w-sm">
          Select a worktree from the sidebar to view changes.
        </p>
      </div>
    );
  }

  // Empty state: no git status loaded yet
  if (!gitStatus) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-8">
        <svg className="animate-spin h-8 w-8 text-[#565f89] mb-4" viewBox="0 0 24 24">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
        <p className="text-[#565f89]">Loading git status...</p>
      </div>
    );
  }

  const hasChanges =
    gitStatus.staged.length > 0 ||
    gitStatus.unstaged.length > 0 ||
    gitStatus.untracked.length > 0;

  // Empty state: no changes
  if (!hasChanges) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-8">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="w-16 h-16 text-[#9ece6a] mb-4"
        >
          <path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
        </svg>
        <h2 className="text-xl font-semibold text-[#9ece6a] mb-2">
          Working Tree Clean
        </h2>
        <p className="text-[#565f89] max-w-sm">
          No changes in this worktree. Start an agent to make changes.
        </p>
      </div>
    );
  }

  // Parse diff by file for display
  const fileDiffs = parseDiffByFile(diffContent);
  const displayDiff = selectedFile
    ? fileDiffs.get(selectedFile) || ""
    : diffContent;
  const diffLines = displayDiff.split("\n");

  return (
    <PanelGroup direction="horizontal" autoSaveId="agentforge-diff">
      {/* File tree panel */}
      <Panel id="file-tree" defaultSize={25} minSize={15} maxSize={40}>
        <div className="flex flex-col h-full bg-[#1a1b26]">
          <DiffFileTree
            gitStatus={gitStatus}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
          />
          <CommitPanel gitStatus={gitStatus} />
        </div>
      </Panel>

      {/* Resize handle */}
      <PanelResizeHandle className="w-1 bg-[#1a1b26] hover:bg-[#7aa2f7] transition-colors cursor-col-resize" />

      {/* Diff content panel */}
      <Panel id="diff-content" defaultSize={75}>
        <div className="h-full bg-[#1a1b26] overflow-auto">
          {/* Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-2 bg-[#1a1b26] border-b border-[#3b4261]">
            <span className="text-sm font-medium text-[#c0caf5]">
              {selectedFile || "All changes"}
            </span>
            {isLoading && (
              <svg className="animate-spin h-4 w-4 text-[#565f89]" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
            )}
          </div>

          {/* Diff content */}
          <div className="p-4 font-mono text-xs">
            {displayDiff ? (
              <div className="space-y-0">
                {diffLines.map((line, idx) => (
                  <DiffLine key={idx} line={line} lineNumber={idx + 1} />
                ))}
              </div>
            ) : (
              <p className="text-[#565f89]">
                {selectedFile
                  ? "No diff available for this file. It may be a new untracked file."
                  : "No diff to display."}
              </p>
            )}
          </div>
        </div>
      </Panel>
    </PanelGroup>
  );
}

export default DiffViewer;
