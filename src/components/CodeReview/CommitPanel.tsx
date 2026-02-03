/**
 * CommitPanel - Commit message input and commit button.
 */

import { useState } from "react";
import { useProjectStore } from "../../stores/projectStore";
import type { GitStatus } from "../../types/project";

interface CommitPanelProps {
  gitStatus: GitStatus;
}

export function CommitPanel({ gitStatus }: CommitPanelProps) {
  const [message, setMessage] = useState("");
  const [isCommitting, setIsCommitting] = useState(false);
  const commit = useProjectStore((state) => state.commit);
  const lastError = useProjectStore((state) => state.lastError);

  const hasStaged = gitStatus.staged.length > 0;

  const handleCommit = async () => {
    if (!message.trim() || !hasStaged || isCommitting) return;

    setIsCommitting(true);
    try {
      await commit(message.trim());
      setMessage(""); // Clear on success
    } catch (err) {
      console.error("Failed to commit:", err);
    } finally {
      setIsCommitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Cmd/Ctrl + Enter to commit
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleCommit();
    }
  };

  return (
    <div className="border-t border-[#3b4261] p-3">
      {/* Staged count */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-[#565f89]">
          {hasStaged ? (
            <>
              <span className="text-[#9ece6a]">{gitStatus.staged.length}</span>{" "}
              file{gitStatus.staged.length !== 1 ? "s" : ""} staged
            </>
          ) : (
            "No files staged"
          )}
        </span>
        {hasStaged && (
          <span className="text-[10px] text-[#565f89]">⌘ + Enter to commit</span>
        )}
      </div>

      {/* Commit message input */}
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={hasStaged ? "Commit message..." : "Stage files to commit"}
        disabled={!hasStaged || isCommitting}
        className={`
          w-full h-20 px-3 py-2 text-sm rounded-md resize-none
          bg-[#1a1b26] border border-[#3b4261]
          text-[#c0caf5] placeholder-[#565f89]
          focus:outline-none focus:border-[#7aa2f7]
          disabled:opacity-50 disabled:cursor-not-allowed
        `}
      />

      {/* Error message */}
      {lastError && (
        <p className="mt-2 text-xs text-[#f7768e] truncate" title={lastError}>
          {lastError}
        </p>
      )}

      {/* Commit button */}
      <button
        onClick={handleCommit}
        disabled={!message.trim() || !hasStaged || isCommitting}
        className={`
          mt-2 w-full py-2 px-4 rounded-md text-sm font-medium
          transition-colors
          ${
            hasStaged && message.trim() && !isCommitting
              ? "bg-[#7aa2f7] text-[#1a1b26] hover:bg-[#89b4fa]"
              : "bg-[#24283b] text-[#565f89] cursor-not-allowed"
          }
        `}
      >
        {isCommitting ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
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
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Committing...
          </span>
        ) : (
          "Commit Changes"
        )}
      </button>
    </div>
  );
}

export default CommitPanel;
