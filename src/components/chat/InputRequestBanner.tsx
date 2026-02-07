/**
 * InputRequestBanner - Alert banner for permission requests.
 *
 * Displays at the top of the chat when the agent needs user input
 * or permission to proceed. Uses v3 warm muted palette.
 */

interface InputRequestBannerProps {
  reason?: string;
}

export function InputRequestBanner({ reason }: InputRequestBannerProps) {
  return (
    <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-[var(--accent-primary-muted)] border-b-2 border-[var(--accent-primary)]">
      <div className="w-7 h-7 rounded-[5px] bg-[var(--accent-primary)] text-white text-[14px] flex items-center justify-center">
        !
      </div>
      <div className="flex-1">
        <p className="text-[12px] font-semibold text-[var(--accent-primary)]">
          Agent needs your input
        </p>
        {reason && (
          <p className="text-[11px] text-[var(--text-secondary)]">{reason}</p>
        )}
      </div>
    </div>
  );
}
