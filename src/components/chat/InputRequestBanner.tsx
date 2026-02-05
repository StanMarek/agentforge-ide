/**
 * InputRequestBanner - Alert banner for permission requests.
 *
 * Displays at the top of the chat when the agent needs user input
 * or permission to proceed.
 */

interface InputRequestBannerProps {
  reason?: string;
}

export function InputRequestBanner({ reason }: InputRequestBannerProps) {
  return (
    <div className="bg-[#e0af68]/10 border-b border-[#e0af68]/30 px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="text-lg">⚠️</span>
        <div>
          <p className="text-[#e0af68] font-medium text-sm">
            Agent needs your input
          </p>
          {reason && (
            <p className="text-[#a9b1d6] text-xs mt-0.5">{reason}</p>
          )}
        </div>
      </div>
    </div>
  );
}
