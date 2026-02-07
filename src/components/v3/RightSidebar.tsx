export function RightSidebar() {
  return (
    <aside className="w-[300px] flex flex-col bg-[var(--bg-primary)] border-l border-[var(--border-color)]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="text-[12px] font-medium text-[var(--text-secondary)]">
          Source Control
        </div>
        <button className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] no-drag">
          ...
        </button>
      </div>

      <div className="px-3 py-2 border-b border-[var(--border-color)]">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="truncate">main</span>
          <span>0 changes</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
          Staged
        </div>
        <div className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
          No staged changes
        </div>

        <div className="px-3 py-2 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
          Changes
        </div>
        <div className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
          Working tree clean
        </div>
      </div>

      <div className="border-t border-[var(--border-color)] p-3 bg-[var(--bg-secondary)]">
        <textarea
          className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded p-2 text-[12px] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)]"
          rows={2}
          placeholder="Commit message..."
          disabled
        />
        <div className="mt-2 flex gap-2">
          <button
            disabled
            className="flex-1 px-3 py-2 rounded bg-[var(--bg-tertiary)] text-[11px] text-[var(--text-muted)]"
          >
            Commit
          </button>
          <button
            disabled
            className="px-3 py-2 rounded bg-[var(--bg-tertiary)] text-[11px] text-[var(--text-muted)]"
          >
            Amend
          </button>
        </div>
      </div>
    </aside>
  );
}

export default RightSidebar;
