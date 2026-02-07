// src/components/git/ChangesTab.tsx
/**
 * ChangesTab — Main changes view with staged/unstaged/untracked sections and diff viewer.
 *
 * Uses react-resizable-panels for a vertical split between file list and diff viewer.
 */

import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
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
    <PanelGroup direction="vertical" className="flex-1">
      {/* File list panel */}
      <Panel defaultSize={selectedFile ? 50 : 100} minSize={20}>
        <div className="overflow-y-auto h-full">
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
      </Panel>

      {/* Resize handle + Diff viewer panel (only when a file is selected) */}
      {selectedFile && (
        <>
          <PanelResizeHandle className="h-[3px] bg-[var(--border-color)] hover:bg-[var(--accent-primary)] transition-colors cursor-row-resize" />
          <Panel defaultSize={50} minSize={15}>
            <DiffViewer filePath={selectedFile} />
          </Panel>
        </>
      )}
    </PanelGroup>
  );
}
