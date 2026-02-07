/**
 * RightSidebar — Git panel sidebar in the V3 layout.
 *
 * Wraps the GitPanel component and initializes the git store
 * with the current repository path.
 */

import { useEffect } from "react";
import { GitPanel } from "../git/GitPanel";
import { useGitStore } from "../../stores/gitStore";

export function RightSidebar() {
  const setRepoPath = useGitStore((s) => s.setRepoPath);

  useEffect(() => {
    // Set the repo path to the current working directory.
    // TODO: Wire to active workspace from AppState when workspace selector is built
    setRepoPath(".");
  }, [setRepoPath]);

  return (
    <aside className="w-[300px] flex flex-col border-l border-[var(--border-color)]">
      <GitPanel />
    </aside>
  );
}

export default RightSidebar;
