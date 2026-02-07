// src/components/git/WorktreeTab.tsx
/**
 * WorktreeTab — Lists worktrees with create/remove actions.
 *
 * Shows each worktree's branch, path, and main status.
 * Provides a form to create new worktrees.
 */

import { useState, useEffect } from "react";
import { useGitStore } from "../../stores/gitStore";

export function WorktreeTab() {
  const worktrees = useGitStore((s) => s.worktrees);
  const refreshWorktrees = useGitStore((s) => s.refreshWorktrees);
  const createWorktree = useGitStore((s) => s.createWorktree);
  const removeWorktree = useGitStore((s) => s.removeWorktree);
  const repoPath = useGitStore((s) => s.repoPath);
  const lastError = useGitStore((s) => s.lastError);
  const clearError = useGitStore((s) => s.clearError);

  const [showForm, setShowForm] = useState(false);
  const [branch, setBranch] = useState("");
  const [path, setPath] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (repoPath) {
      refreshWorktrees();
    }
  }, [repoPath, refreshWorktrees]);

  const handleCreate = async () => {
    if (!branch.trim() || !path.trim()) return;
    setCreating(true);
    try {
      await createWorktree(branch.trim(), path.trim());
      setBranch("");
      setPath("");
      setShowForm(false);
    } catch {
      // Error stored in gitStore.lastError
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      {lastError && (
        <div className="mx-3 mt-2 px-2.5 py-1.5 rounded-[5px] bg-[rgba(192,96,96,0.1)] border border-[var(--color-error-muted)] text-[11px] text-[var(--color-error)] flex items-center justify-between">
          <span className="truncate">{lastError}</span>
          <button onClick={clearError} className="ml-2 flex-shrink-0 hover:opacity-70">&times;</button>
        </div>
      )}
      {worktrees.length === 0 ? (
        <div className="px-3 py-6 text-center text-[12px] text-[var(--text-muted)]">
          No worktrees found
        </div>
      ) : (
        <div className="py-1">
          {worktrees.map((wt) => (
            <div
              key={wt.path}
              className="group flex items-center justify-between px-3 py-2 hover:bg-[var(--bg-hover)]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <svg
                    className="w-3 h-3 flex-shrink-0"
                    viewBox="0 0 16 16"
                    fill="var(--color-purple)"
                  >
                    <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z" />
                  </svg>
                  <span className="text-[12px] text-[var(--text-primary)] truncate">
                    {wt.branch}
                  </span>
                  {wt.is_main && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-[var(--color-info-muted)] text-[var(--color-info)]">
                      main
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                  {wt.path}
                </div>
              </div>

              {!wt.is_main && (
                <button
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--color-error)] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                  onClick={async () => {
                    try { await removeWorktree(wt.path); } catch { /* error set in store */ }
                  }}
                  title="Remove worktree"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create worktree form */}
      <div className="border-t border-[var(--border-color)] p-3">
        {showForm ? (
          <div className="space-y-2">
            <input
              className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[5px] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)]"
              placeholder="Branch name..."
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
            />
            <input
              className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-[5px] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] placeholder:text-[var(--text-muted)]"
              placeholder="Worktree path..."
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                className="flex-1 px-3 py-1.5 rounded-[5px] text-[11px] font-medium bg-[var(--accent-primary)] text-white hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleCreate}
                disabled={creating || !branch.trim() || !path.trim()}
              >
                {creating ? "Creating..." : "Create"}
              </button>
              <button
                className="px-3 py-1.5 rounded-[5px] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-[var(--bg-tertiary)]"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            className="w-full px-3 py-1.5 rounded-[5px] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)]"
            onClick={() => setShowForm(true)}
          >
            + New Worktree
          </button>
        )}
      </div>
    </div>
  );
}
