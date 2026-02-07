/**
 * TypeScript types for git operations.
 *
 * Mirrors Rust structs from src-tauri/src/commands/git_commands.rs
 * and src-tauri/src/commands/workspace_commands.rs
 */

/** Git repository status — mirrors Rust GitStatus */
export interface GitStatus {
  branch: string | null;
  is_clean: boolean;
  staged: string[];
  unstaged: string[];
  untracked: string[];
}

/** Worktree information — mirrors Rust WorktreeInfo */
export interface WorktreeInfo {
  path: string;
  branch: string;
  is_main: boolean;
}

/** Per-file diff statistics — mirrors Rust FileDiffStat */
export interface FileDiffStat {
  insertions: number;
  deletions: number;
}

/** File change status derived from porcelain output */
export type FileStatus = "added" | "modified" | "deleted" | "renamed" | "untracked";

/** Which section a file belongs to */
export type FileSection = "staged" | "unstaged" | "untracked";

/** A file entry for display in the changes list */
export interface FileEntry {
  path: string;
  status: FileStatus;
  section: FileSection;
}
