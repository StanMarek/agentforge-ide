/**
 * WorktreeList - List of managed worktrees with status indicators.
 */

import { useProjectStore } from "../../stores/projectStore";
import type { WorktreeInfo, WorktreeStatus } from "../../types/project";

/** Get status indicator color and label */
function getStatusProps(status: WorktreeStatus): {
  color: string;
  label: string;
  pulse?: boolean;
} {
  switch (status) {
    case "idle":
      return { color: "#565f89", label: "Idle" };
    case "agent_running":
      return { color: "#9ece6a", label: "Agent running", pulse: true };
    case "has_changes":
      return { color: "#e0af68", label: "Has changes" };
    case "ready_to_merge":
      return { color: "#7aa2f7", label: "Ready to merge" };
    default:
      return { color: "#565f89", label: "Unknown" };
  }
}

/** Single worktree item */
function WorktreeItem({
  worktree,
  isSelected,
}: {
  worktree: WorktreeInfo;
  isSelected: boolean;
}) {
  const selectWorktree = useProjectStore((state) => state.selectWorktree);
  const spawnAgentForWorktree = useProjectStore(
    (state) => state.spawnAgentForWorktree
  );
  const stopAgentForWorktree = useProjectStore(
    (state) => state.stopAgentForWorktree
  );
  const openWorktreeTerminal = useProjectStore(
    (state) => state.openWorktreeTerminal
  );
  const deleteWorktree = useProjectStore((state) => state.deleteWorktree);
  const mergeWorktree = useProjectStore((state) => state.mergeWorktree);

  const statusProps = getStatusProps(worktree.status);
  const isAgentRunning = worktree.status === "agent_running";

  const handleClick = () => selectWorktree(worktree.id);

  const handleStartAgent = (e: React.MouseEvent) => {
    e.stopPropagation();
    spawnAgentForWorktree(worktree.id);
  };

  const handleStopAgent = (e: React.MouseEvent) => {
    e.stopPropagation();
    stopAgentForWorktree(worktree.id);
  };

  const handleOpenTerminal = (e: React.MouseEvent) => {
    e.stopPropagation();
    openWorktreeTerminal(worktree.id);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Delete worktree "${worktree.name}"?`)) {
      deleteWorktree(worktree.id);
    }
  };

  const handleMerge = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Merge branch "${worktree.branch}" into ${worktree.base_branch}?`)) {
      try {
        await mergeWorktree(worktree.id);
      } catch (err) {
        console.error("Failed to merge:", err);
      }
    }
  };

  const canMerge = worktree.status === "has_changes" || worktree.status === "ready_to_merge";

  return (
    <div
      onClick={handleClick}
      className={`
        group flex flex-col px-3 py-2 cursor-pointer transition-colors
        ${isSelected ? "bg-[#24283b]" : "hover:bg-[#1f2335]"}
      `}
    >
      <div className="flex items-center gap-2">
        {/* Status indicator */}
        <div
          className="w-2 h-2 rounded-full shrink-0"
          style={{
            backgroundColor: statusProps.color,
            boxShadow: statusProps.pulse
              ? `0 0 6px ${statusProps.color}`
              : undefined,
            animation: statusProps.pulse
              ? "pulse 2s ease-in-out infinite"
              : undefined,
          }}
          title={statusProps.label}
        />

        {/* Branch name */}
        <span
          className={`flex-1 text-sm truncate ${
            isSelected ? "text-[#c0caf5]" : "text-[#a9b1d6]"
          }`}
        >
          {worktree.branch}
        </span>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {/* Start/Stop agent button */}
          {isAgentRunning ? (
            <button
              onClick={handleStopAgent}
              className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#f7768e] transition-colors"
              title="Stop agent"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <rect x="4" y="4" width="8" height="8" rx="1" />
              </svg>
            </button>
          ) : (
            <button
              onClick={handleStartAgent}
              className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#9ece6a] transition-colors"
              title="Start agent"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path d="M4 3.5a.5.5 0 0 1 .757-.43l8 4.8a.5.5 0 0 1 0 .86l-8 4.8A.5.5 0 0 1 4 13V3.5z" />
              </svg>
            </button>
          )}

          {/* Open terminal button */}
          <button
            onClick={handleOpenTerminal}
            className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#c0caf5] transition-colors"
            title="Open in Ghostty"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M2 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4zm2-.5a.5.5 0 0 0-.5.5v8a.5.5 0 0 0 .5.5h8a.5.5 0 0 0 .5-.5V4a.5.5 0 0 0-.5-.5H4z" />
              <path d="M5.5 6.5a.5.5 0 0 1 .5-.5h.25a.5.5 0 0 1 0 1H6a.5.5 0 0 1-.5-.5z" />
            </svg>
          </button>

          {/* Merge button */}
          {canMerge && (
            <button
              onClick={handleMerge}
              className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#7aa2f7] transition-colors"
              title={`Merge into ${worktree.base_branch}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path d="M5 3.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0zm0 2.122a2.25 2.25 0 1 0-1.5 0v.878A2.25 2.25 0 0 0 5.75 8.5h1.5v2.128a2.251 2.251 0 1 0 1.5 0V8.5h1.5a2.25 2.25 0 0 0 2.25-2.25v-.878a2.25 2.25 0 1 0-1.5 0v.878a.75.75 0 0 1-.75.75h-4.5a.75.75 0 0 1-.75-.75v-.878zM12.5 3.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0zM8.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0z" />
              </svg>
            </button>
          )}

          {/* Delete button */}
          <button
            onClick={handleDelete}
            className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#f7768e] transition-colors"
            title="Delete worktree"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M5.5 5.5a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5.5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6zm2.5-.5a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5z" />
              <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Task description (if any) */}
      {worktree.task && (
        <p className="mt-1 text-xs text-[#565f89] truncate pl-4">
          {worktree.task}
        </p>
      )}
    </div>
  );
}

export function WorktreeList() {
  const worktrees = useProjectStore((state) => state.worktrees);
  const selectedWorktreeId = useProjectStore((state) => state.selectedWorktreeId);
  const project = useProjectStore((state) => state.project);

  const worktreeList = Array.from(worktrees.values());

  if (!project) {
    return null;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {worktreeList.length > 0 ? (
        <div className="py-1">
          {worktreeList.map((worktree) => (
            <WorktreeItem
              key={worktree.id}
              worktree={worktree}
              isSelected={worktree.id === selectedWorktreeId}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-32 px-4 text-center">
          <p className="text-sm text-[#565f89] mb-1">No worktrees</p>
          <p className="text-xs text-[#3b4261]">
            Create one to start working
          </p>
        </div>
      )}
    </div>
  );
}

export default WorktreeList;
