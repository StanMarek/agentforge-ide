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
    <div className="bg-[#c9775a]/10 border-b border-[#c9775a]/30 px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="text-lg">⚠️</span>
        <div>
          <p className="text-[#c9775a] font-medium text-sm">
            Agent needs your input
          </p>
          {reason && (
            <p className="text-[#a0a0a0] text-xs mt-0.5">{reason}</p>
          )}
        </div>
      </div>
    </div>
  );
}
