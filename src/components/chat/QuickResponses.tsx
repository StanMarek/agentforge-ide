/**
 * QuickResponses - Context-aware quick response buttons.
 *
 * Shows suggested actions based on agent status (permission requests, etc.).
 * From v3-input-state mockup design.
 */

interface QuickResponseOption {
  label: string;
  message: string;
  variant?: "approve" | "default";
}

interface QuickResponsesProps {
  options: QuickResponseOption[];
  onSelect: (message: string) => void;
  /** Called when an approve-variant option is clicked (bypasses onSelect) */
  onApprove?: () => void;
}

export function QuickResponses({ options, onSelect, onApprove }: QuickResponsesProps) {
  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 px-3.5 pb-2">
      {options.map((option) => (
        <button
          key={option.label}
          onClick={() =>
            option.variant === "approve" && onApprove
              ? onApprove()
              : onSelect(option.message)
          }
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            option.variant === "approve"
              ? "text-[var(--color-success)] bg-[var(--color-success-muted)] border border-[rgba(90,154,80,0.3)] hover:bg-[rgba(90,154,80,0.2)]"
              : "text-[var(--text-secondary)] bg-[var(--bg-tertiary)] border border-[var(--border-color)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Generate quick response options based on permission denial context */
export function getQuickResponseOptions(
  toolName?: string,
  toolInput?: Record<string, unknown>
): QuickResponseOption[] {
  const command = typeof toolInput?.command === "string" ? toolInput.command : undefined;
  const filePath = typeof toolInput?.file_path === "string" ? toolInput.file_path : undefined;

  const options: QuickResponseOption[] = [
    { label: "Yes, proceed", message: "yes", variant: "approve" },
    { label: "Skip this step", message: "Skip this step and continue with the next task." },
  ];

  if (toolName === "Bash" && command) {
    if (command.includes("npm install")) {
      options.push({
        label: "Use yarn instead",
        message: `Use yarn instead: ${command.replace("npm install", "yarn add")}`,
      });
    }
    if (command.includes("npm run")) {
      options.push({
        label: "Use pnpm instead",
        message: `Use pnpm instead: ${command.replace("npm run", "pnpm")}`,
      });
    }
  }

  if (toolName === "Write" && filePath) {
    options.push({
      label: "Show diff first",
      message: `Before writing, show me the diff of changes you plan to make to ${filePath}.`,
    });
  }

  return options;
}
