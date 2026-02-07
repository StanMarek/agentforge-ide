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
}

export function QuickResponses({ options, onSelect }: QuickResponsesProps) {
  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 px-4 pb-2">
      {options.map((option) => (
        <button
          key={option.label}
          onClick={() => onSelect(option.message)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            option.variant === "approve"
              ? "text-[#5a9a50] bg-[#5a9a50]/10 border border-[#5a9a50]/30 hover:bg-[#5a9a50]/20"
              : "text-[#a0a0a0] bg-[#242424] border border-[#303030] hover:bg-[#2a2a2a] hover:text-[#e0e0e0]"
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
  const command = toolInput?.command as string | undefined;
  const filePath = toolInput?.file_path as string | undefined;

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
