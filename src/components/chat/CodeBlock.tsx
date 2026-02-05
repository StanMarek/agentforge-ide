/**
 * CodeBlock - Syntax highlighted code display.
 *
 * Uses react-syntax-highlighter with oneDark theme for consistent
 * code rendering in chat messages and tool results.
 */

import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/cjs/styles/prism";

interface CodeBlockProps {
  code: string;
  language?: string;
  maxHeight?: string;
}

export function CodeBlock({
  code,
  language = "text",
  maxHeight = "200px",
}: CodeBlockProps) {
  return (
    <div className="rounded overflow-hidden" style={{ maxHeight }}>
      <SyntaxHighlighter
        language={language}
        style={oneDark}
        customStyle={{
          margin: 0,
          padding: "0.75rem",
          fontSize: "0.8125rem",
          background: "#1a1b26",
          maxHeight,
          overflow: "auto",
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}
