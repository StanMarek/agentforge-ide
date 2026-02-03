/**
 * NewWorktreeForm - Form to create a new worktree with optional task.
 */

import { useState } from "react";
import { useProjectStore } from "../../stores/projectStore";

interface NewWorktreeFormProps {
  onClose: () => void;
}

export function NewWorktreeForm({ onClose }: NewWorktreeFormProps) {
  const createWorktree = useProjectStore((state) => state.createWorktree);
  const isLoading = useProjectStore((state) => state.isLoading);

  const [branchName, setBranchName] = useState("");
  const [task, setTask] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!branchName.trim()) return;

    try {
      await createWorktree(branchName.trim(), task.trim() || undefined);
      onClose();
    } catch (err) {
      console.error("Failed to create worktree:", err);
    }
  };

  const inputClass =
    "w-full bg-[#1a1b26] border border-[#3b4261] rounded px-2 py-1.5 text-sm text-[#c0caf5] focus:border-[#7aa2f7] focus:outline-none";
  const labelClass = "block text-xs text-[#a9b1d6] mb-1";

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#24283b] border-b border-[#3b4261] p-3"
    >
      {/* Branch name input */}
      <div className="mb-3">
        <label htmlFor="branch-name" className={labelClass}>
          Branch Name
        </label>
        <input
          id="branch-name"
          type="text"
          value={branchName}
          onChange={(e) => setBranchName(e.target.value)}
          placeholder="feature/my-feature"
          className={inputClass}
          autoFocus
          disabled={isLoading}
        />
      </div>

      {/* Task description input */}
      <div className="mb-3">
        <label htmlFor="task" className={labelClass}>
          Task (Optional)
        </label>
        <textarea
          id="task"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          placeholder="Describe what the agent should work on..."
          className={`${inputClass} resize-none`}
          rows={3}
          disabled={isLoading}
        />
        <p className="mt-1 text-xs text-[#565f89]">
          This will be passed to Claude Code when starting the agent.
        </p>
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#3b4261] text-[#c0caf5] rounded hover:bg-[#414868] transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading || !branchName.trim()}
          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#7aa2f7] text-[#1a1b26] rounded hover:bg-[#89b4fa] transition-colors disabled:opacity-50"
        >
          {isLoading ? "Creating..." : "Create"}
        </button>
      </div>
    </form>
  );
}

export default NewWorktreeForm;
