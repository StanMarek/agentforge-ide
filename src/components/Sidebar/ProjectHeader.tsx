/**
 * ProjectHeader - Shows project info or "Open Project" prompt.
 */

import { open } from "@tauri-apps/plugin-dialog";
import { useProjectStore } from "../../stores/projectStore";

export function ProjectHeader() {
  const project = useProjectStore((state) => state.project);
  const openProject = useProjectStore((state) => state.openProject);
  const closeProject = useProjectStore((state) => state.closeProject);
  const requirements = useProjectStore((state) => state.requirements);

  const handleOpenProject = async () => {
    try {
      // Open a folder picker dialog
      const path = await open({
        directory: true,
        multiple: false,
        title: "Select a Git Repository",
      });

      if (path && typeof path === "string") {
        await openProject(path);
      }
    } catch (err) {
      console.error("Failed to open project:", err);
    }
  };

  if (!project) {
    return (
      <div className="px-3 py-4 border-b border-[#3b4261]">
        <h2 className="text-sm font-semibold text-[#c0caf5] mb-3">AgentForge</h2>

        {/* Requirements status */}
        {requirements && (
          <div className="mb-3 space-y-1">
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  requirements.ghostty_available ? "bg-[#9ece6a]" : "bg-[#f7768e]"
                }`}
              />
              <span className="text-[#a9b1d6]">
                Ghostty {requirements.ghostty_available ? "ready" : "not found"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  requirements.claude_available ? "bg-[#9ece6a]" : "bg-[#f7768e]"
                }`}
              />
              <span className="text-[#a9b1d6]">
                Claude {requirements.claude_available ? "ready" : "not found"}
              </span>
            </div>
          </div>
        )}

        <button
          onClick={handleOpenProject}
          className="w-full px-3 py-2 text-sm font-medium bg-[#7aa2f7] text-[#1a1b26] rounded hover:bg-[#89b4fa] transition-colors"
        >
          Open Project
        </button>
      </div>
    );
  }

  return (
    <div className="px-3 py-3 border-b border-[#3b4261]">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-sm font-semibold text-[#c0caf5] truncate">
          {project.name}
        </h2>
        <button
          onClick={() => closeProject()}
          className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#f7768e] transition-colors"
          title="Close project"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="w-3.5 h-3.5"
          >
            <path d="M4.28 3.22a.75.75 0 0 0-1.06 1.06L6.94 8l-3.72 3.72a.75.75 0 1 0 1.06 1.06L8 9.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L9.06 8l3.72-3.72a.75.75 0 0 0-1.06-1.06L8 6.94 4.28 3.22Z" />
          </svg>
        </button>
      </div>
      <div className="flex items-center gap-2 text-xs text-[#565f89]">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 16 16"
          fill="currentColor"
          className="w-3 h-3"
        >
          <path d="M5 5.5A3.5 3.5 0 0 1 8.5 2h.75a.75.75 0 0 1 0 1.5H8.5a2 2 0 0 0 0 4h.75a.75.75 0 0 1 0 1.5H8.5A3.5 3.5 0 0 1 5 5.5Zm2.5 4a.75.75 0 0 0 0 1.5h.5a2 2 0 0 1 0 4h-.5a.75.75 0 0 0 0 1.5h.5a3.5 3.5 0 0 0 0-7h-.5Z" />
        </svg>
        <span>{project.default_branch}</span>
      </div>
    </div>
  );
}

export default ProjectHeader;
