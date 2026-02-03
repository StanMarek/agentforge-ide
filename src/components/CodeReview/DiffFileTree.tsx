/**
 * DiffFileTree - Shows changed files with staging controls.
 */

import { useProjectStore } from "../../stores/projectStore";
import type { GitStatus } from "../../types/project";

interface FileItemProps {
  file: string;
  status: "staged" | "unstaged" | "untracked";
  isSelected: boolean;
  onSelect: () => void;
  onStage?: () => void;
  onUnstage?: () => void;
}

function FileItem({
  file,
  status,
  isSelected,
  onSelect,
  onStage,
  onUnstage,
}: FileItemProps) {
  const statusConfig = {
    staged: {
      indicator: "S",
      color: "#9ece6a",
      bgColor: "bg-[#9ece6a]/10",
    },
    unstaged: {
      indicator: "M",
      color: "#e0af68",
      bgColor: "bg-[#e0af68]/10",
    },
    untracked: {
      indicator: "?",
      color: "#565f89",
      bgColor: "bg-[#565f89]/10",
    },
  };

  const config = statusConfig[status];

  return (
    <div
      onClick={onSelect}
      className={`
        group flex items-center gap-2 px-2 py-1 cursor-pointer transition-colors text-xs
        ${isSelected ? "bg-[#24283b]" : "hover:bg-[#1f2335]"}
      `}
    >
      {/* Status indicator */}
      <span
        className={`w-4 text-center font-mono font-semibold ${config.bgColor} rounded`}
        style={{ color: config.color }}
      >
        {config.indicator}
      </span>

      {/* File path */}
      <span
        className={`flex-1 truncate ${
          isSelected ? "text-[#c0caf5]" : "text-[#a9b1d6]"
        }`}
        title={file}
      >
        {file}
      </span>

      {/* Stage/Unstage button */}
      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
        {status === "staged" && onUnstage && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onUnstage();
            }}
            className="p-0.5 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#f7768e] transition-colors"
            title="Unstage"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3 h-3"
            >
              <path d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-9zM5 5.75a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 5 5.75z" />
            </svg>
          </button>
        )}
        {(status === "unstaged" || status === "untracked") && onStage && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onStage();
            }}
            className="p-0.5 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#9ece6a] transition-colors"
            title="Stage"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3 h-3"
            >
              <path d="M8 1a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 8 1z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

interface DiffFileTreeProps {
  gitStatus: GitStatus;
  selectedFile: string | null;
  onSelectFile: (file: string | null) => void;
}

export function DiffFileTree({
  gitStatus,
  selectedFile,
  onSelectFile,
}: DiffFileTreeProps) {
  const stageFile = useProjectStore((state) => state.stageFile);
  const unstageFile = useProjectStore((state) => state.unstageFile);

  const handleStage = async (file: string) => {
    try {
      await stageFile(file);
    } catch (err) {
      console.error("Failed to stage file:", err);
    }
  };

  const handleUnstage = async (file: string) => {
    try {
      await unstageFile(file);
    } catch (err) {
      console.error("Failed to unstage file:", err);
    }
  };

  const hasStaged = gitStatus.staged.length > 0;
  const hasUnstaged = gitStatus.unstaged.length > 0;
  const hasUntracked = gitStatus.untracked.length > 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-[#3b4261] shrink-0">
        <h3 className="text-xs font-semibold text-[#565f89] uppercase tracking-wider">
          Changed Files
        </h3>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto py-1">
        {/* All changes option */}
        <div
          onClick={() => onSelectFile(null)}
          className={`
            flex items-center gap-2 px-2 py-1 cursor-pointer transition-colors text-xs
            ${selectedFile === null ? "bg-[#24283b]" : "hover:bg-[#1f2335]"}
          `}
        >
          <span className="w-4 text-center font-mono text-[#7aa2f7]">*</span>
          <span
            className={`flex-1 ${
              selectedFile === null ? "text-[#c0caf5]" : "text-[#a9b1d6]"
            }`}
          >
            All changes
          </span>
        </div>

        {/* Staged files section */}
        {hasStaged && (
          <>
            <div className="px-3 py-1.5 mt-2">
              <span className="text-[10px] font-semibold text-[#9ece6a] uppercase tracking-wider">
                Staged ({gitStatus.staged.length})
              </span>
            </div>
            {gitStatus.staged.map((file) => (
              <FileItem
                key={`staged-${file}`}
                file={file}
                status="staged"
                isSelected={selectedFile === file}
                onSelect={() => onSelectFile(file)}
                onUnstage={() => handleUnstage(file)}
              />
            ))}
          </>
        )}

        {/* Unstaged files section */}
        {hasUnstaged && (
          <>
            <div className="px-3 py-1.5 mt-2">
              <span className="text-[10px] font-semibold text-[#e0af68] uppercase tracking-wider">
                Modified ({gitStatus.unstaged.length})
              </span>
            </div>
            {gitStatus.unstaged.map((file) => (
              <FileItem
                key={`unstaged-${file}`}
                file={file}
                status="unstaged"
                isSelected={selectedFile === file}
                onSelect={() => onSelectFile(file)}
                onStage={() => handleStage(file)}
              />
            ))}
          </>
        )}

        {/* Untracked files section */}
        {hasUntracked && (
          <>
            <div className="px-3 py-1.5 mt-2">
              <span className="text-[10px] font-semibold text-[#565f89] uppercase tracking-wider">
                Untracked ({gitStatus.untracked.length})
              </span>
            </div>
            {gitStatus.untracked.map((file) => (
              <FileItem
                key={`untracked-${file}`}
                file={file}
                status="untracked"
                isSelected={selectedFile === file}
                onSelect={() => onSelectFile(file)}
                onStage={() => handleStage(file)}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

export default DiffFileTree;
