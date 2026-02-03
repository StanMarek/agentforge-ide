/**
 * Sidebar - Main sidebar component with project header, worktree list, and actions.
 */

import { useState } from "react";
import { useProjectStore } from "../../stores/projectStore";
import { ProjectHeader } from "./ProjectHeader";
import { WorktreeList } from "./WorktreeList";
import { NewWorktreeForm } from "./NewWorktreeForm";

export function Sidebar() {
  const project = useProjectStore((state) => state.project);
  const [showNewWorktreeForm, setShowNewWorktreeForm] = useState(false);

  return (
    <div className="flex flex-col h-full bg-[#1a1b26] border-r border-[#3b4261]">
      {/* Project header */}
      <ProjectHeader />

      {/* Worktrees section */}
      {project && (
        <>
          {/* Worktrees header */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-[#3b4261] shrink-0">
            <h3 className="text-xs font-semibold text-[#565f89] uppercase tracking-wider">
              Worktrees
            </h3>
            <button
              onClick={() => setShowNewWorktreeForm(!showNewWorktreeForm)}
              className="px-2 py-0.5 text-xs font-medium bg-[#7aa2f7] text-[#1a1b26] rounded hover:bg-[#89b4fa] transition-colors"
            >
              + New
            </button>
          </div>

          {/* New worktree form */}
          {showNewWorktreeForm && (
            <NewWorktreeForm onClose={() => setShowNewWorktreeForm(false)} />
          )}

          {/* Worktree list */}
          <WorktreeList />
        </>
      )}
    </div>
  );
}

export default Sidebar;
