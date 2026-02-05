/**
 * CodeBlock - Code display component.
 *
 * Displays code in a monospace font with basic styling.
 */

interface CodeBlockProps {
  code: string;
  language?: string;
  maxHeight?: string;
}

export function CodeBlock({
  code,
  maxHeight = "200px",
}: CodeBlockProps) {
  return (
    <div
      className="rounded overflow-auto bg-[#1a1b26] p-3"
      style={{ maxHeight }}
    >
      <pre className="text-xs text-[#a9b1d6] font-mono whitespace-pre-wrap m-0">
        {code}
      </pre>
    </div>
  );
}
