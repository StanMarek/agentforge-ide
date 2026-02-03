/**
 * CodeReview module exports.
 */

import { DiffViewer as DiffViewerComponent } from "./DiffViewer";
export { DiffFileTree } from "./DiffFileTree";
export { CommitPanel } from "./CommitPanel";

// Re-export DiffViewer
export const DiffViewer = DiffViewerComponent;

/** Main CodeReview component wrapping DiffViewer */
export function CodeReview() {
  return (
    <div className="h-full bg-[#1a1b26]">
      <DiffViewerComponent />
    </div>
  );
}

export default CodeReview;
