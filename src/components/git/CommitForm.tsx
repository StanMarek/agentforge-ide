// src/components/git/CommitForm.tsx
/**
 * CommitForm — Commit message input with Commit button.
 *
 * Fixed at the bottom of the git panel. Disabled when no staged files exist.
 */

import { useState } from "react";
import { useGitStore } from "../../stores/gitStore";

export function CommitForm() {
  const [message, setMessage] = useState("");
  const [isCommitting, setIsCommitting] = useState(false);
  const status = useGitStore((s) => s.status);
  const commit = useGitStore((s) => s.commit);
  const lastError = useGitStore((s) => s.lastError);

  const hasStagedFiles = (status?.staged.length ?? 0) > 0;
  const canCommit = hasStagedFiles && message.trim().length > 0 && !isCommitting;

  const handleCommit = async () => {
    if (!canCommit) return;
    setIsCommitting(true);
    try {
      await commit(message.trim());
      setMessage("");
    } catch {
      // Error is stored in gitStore.lastError
    } finally {
      setIsCommitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canCommit) {
      e.preventDefault();
      handleCommit();
    }
  };

  return (
    <div className="border-t border-[var(--border-color)] p-3 bg-[var(--bg-secondary)]">
      {lastError && (
        <div className="mb-2 px-2 py-1 rounded bg-[var(--color-error-muted)] text-[10px] text-[var(--color-error)]">
          {lastError}
        </div>
      )}

      <textarea
        className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[5px] px-2.5 py-2 text-[12px] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)]"
        rows={2}
        placeholder="Commit message..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={!hasStagedFiles}
      />
      <div className="mt-2 flex gap-2">
        <button
          className={`flex-1 px-3 py-1.5 rounded-[5px] text-[11px] font-medium transition-colors ${
            canCommit
              ? "bg-[var(--color-success)] text-[var(--bg-primary)] hover:brightness-110"
              : "bg-[var(--bg-tertiary)] text-[var(--text-muted)] cursor-not-allowed"
          }`}
          disabled={!canCommit}
          onClick={handleCommit}
        >
          {isCommitting
            ? "Committing..."
            : `Commit${hasStagedFiles ? ` (${status?.staged.length ?? 0} file${(status?.staged.length ?? 0) > 1 ? "s" : ""})` : ""}`}
        </button>
      </div>
      {hasStagedFiles && (
        <div className="mt-1 text-[10px] text-[var(--text-muted)] text-center">
          ⌘+Enter to commit
        </div>
      )}
    </div>
  );
}
