// src/components/git/ChangesTab.tsx
/**
 * ChangesTab — Main changes view with staged/unstaged/untracked sections and diff viewer.
 *
 * Composes ChangeSection components for each file group and shows an inline
 * DiffViewer for the selected file.
 */

import { useGitStore } from "../../stores/gitStore";
import { ChangeSection } from "./ChangeSection";
import { DiffViewer } from "./DiffViewer";

export function ChangesTab() {
  const status = useGitStore((s) => s.status);
  const selectedFile = useGitStore((s) => s.selectedFile);
  const selectFile = useGitStore((s) => s.selectFile);
  const stageFile = useGitStore((s) => s.stageFile);
  const unstageFile = useGitStore((s) => s.unstageFile);
  const stageAll = useGitStore((s) => s.stageAll);
  const unstageAll = useGitStore((s) => s.unstageAll);

  if (!status) {
    return (
      <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
        Loading status...
      </div>
    );
  }

  if (status.is_clean) {
    return (
      <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
        Working tree clean
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* File list */}
      <div className="flex-1 overflow-y-auto">
        <ChangeSection
          section="staged"
          files={status.staged}
          selectedFile={selectedFile}
          onSelectFile={selectFile}
          onUnstage={unstageFile}
          onBulkAction={unstageAll}
          bulkActionLabel="Unstage All"
        />
        <ChangeSection
          section="unstaged"
          files={status.unstaged}
          selectedFile={selectedFile}
          onSelectFile={selectFile}
          onStage={stageFile}
          onBulkAction={stageAll}
          bulkActionLabel="Stage All"
        />
        <ChangeSection
          section="untracked"
          files={status.untracked}
          selectedFile={selectedFile}
          onSelectFile={selectFile}
          onStage={stageFile}
        />
      </div>

      {/* Diff viewer (shown when a file is selected) */}
      {selectedFile && <DiffViewer filePath={selectedFile} />}
    </div>
  );
}
