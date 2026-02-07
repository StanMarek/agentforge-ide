// src/components/git/GitPanel.tsx
/**
 * GitPanel — Main git sidebar container with tabs and header.
 *
 * Provides the tabbed navigation (Changes / Worktrees), branch header,
 * and renders the active tab content. CommitForm is pinned at the bottom
 * when the Changes tab is active.
 */

import { useGitStore } from "../../stores/gitStore";
import type { GitTab } from "../../stores/gitStore";
import { ChangesTab } from "./ChangesTab";
import { CommitForm } from "./CommitForm";
import { WorktreeTab } from "./WorktreeTab";

export function GitPanel() {
  const status = useGitStore((s) => s.status);
  const loading = useGitStore((s) => s.loading);
  const activeTab = useGitStore((s) => s.activeTab);
  const setActiveTab = useGitStore((s) => s.setActiveTab);
  const refreshStatus = useGitStore((s) => s.refreshStatus);

  const totalChanges =
    (status?.staged.length ?? 0) +
    (status?.unstaged.length ?? 0) +
    (status?.untracked.length ?? 0);

  const tabs: { key: GitTab; label: string; count?: number }[] = [
    { key: "changes", label: "Changes", count: totalChanges },
    { key: "worktrees", label: "Worktrees" },
  ];

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="text-[12px] font-medium text-[var(--text-secondary)]">
          Source Control
        </div>
        <button
          className="w-[24px] h-[24px] flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          onClick={() => refreshStatus()}
          title="Refresh"
        >
          <svg
            className={`w-3 h-3 ${loading ? "animate-spin" : ""}`}
            viewBox="0 0 16 16"
            fill="currentColor"
          >
            <path d="M8 3a5 5 0 014.546 2.914.5.5 0 01-.908.418A4 4 0 108 12a4 4 0 003.638-2.332.5.5 0 01.908.418A5 5 0 118 3z" />
            <path d="M12 1.5a.5.5 0 01.5.5v3a.5.5 0 01-.5.5H9a.5.5 0 010-1h2.5V2a.5.5 0 01.5-.5z" />
          </svg>
        </button>
      </div>

      {/* Branch info */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-color)]">
        <div className="flex items-center gap-1.5">
          <svg
            className="w-3 h-3 flex-shrink-0"
            viewBox="0 0 16 16"
            fill="var(--color-purple)"
          >
            <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z" />
          </svg>
          <span className="text-[11px] text-[var(--text-primary)] truncate">
            {status?.branch ?? "\u2014"}
          </span>
        </div>
        <span className="text-[10px] text-[var(--text-muted)]">
          {totalChanges} change{totalChanges !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-color)]">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] transition-colors ${
              activeTab === tab.key
                ? "text-[var(--accent-primary)] border-b-2 border-[var(--accent-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span
                className={`text-[9px] px-1 py-0.5 rounded-full ${
                  activeTab === tab.key
                    ? "bg-[var(--accent-primary-muted)] text-[var(--accent-primary)]"
                    : "bg-[var(--bg-tertiary)] text-[var(--text-muted)]"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeTab === "changes" && <ChangesTab />}
        {activeTab === "worktrees" && <WorktreeTab />}
      </div>

      {/* Commit form (only on changes tab) */}
      {activeTab === "changes" && <CommitForm />}
    </div>
  );
}
