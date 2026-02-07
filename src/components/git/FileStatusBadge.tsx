// src/components/git/FileStatusBadge.tsx
/**
 * FileStatusBadge — Small colored badge showing a file's git status letter.
 *
 * Displays A/M/D/R/? with matching color from the Tokyo Night theme.
 */

import type { FileStatus } from "../../types/git";
import { FILE_STATUS_STYLES } from "../../utils/gitHelpers";

interface FileStatusBadgeProps {
  status: FileStatus;
}

export function FileStatusBadge({ status }: FileStatusBadgeProps) {
  const style = FILE_STATUS_STYLES[status];

  return (
    <span
      className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-[3px] text-[10px] font-bold leading-none flex-shrink-0"
      style={{ color: style.color, backgroundColor: style.bgColor }}
    >
      {style.letter}
    </span>
  );
}
