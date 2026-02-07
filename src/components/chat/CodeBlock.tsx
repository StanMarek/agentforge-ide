/**
 * CodeBlock - Code display component.
 *
 * Displays code in a monospace font with basic styling.
 * Uses v3 warm muted palette.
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
      className="rounded overflow-auto bg-[#161616] p-3"
      style={{ maxHeight }}
    >
      <pre className="text-xs text-[#a0a0a0] font-mono whitespace-pre-wrap m-0">
        {code}
      </pre>
    </div>
  );
}
