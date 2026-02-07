/**
 * CodeBlock - Code display with syntax highlighting via Prism.js.
 *
 * Uses v3 warm muted palette.
 *
 * Security note: dangerouslySetInnerHTML is safe here because Prism.highlight()
 * generates HTML from code strings using its own grammar tokenizer — it does NOT
 * pass through arbitrary user HTML. The input is always a code string, never
 * user-generated HTML content.
 */

import { useMemo } from "react";
import Prism from "prismjs";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-json";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-rust";
import "prismjs/components/prism-python";
import "prismjs/components/prism-css";
import "prismjs/components/prism-markdown";

interface CodeBlockProps {
  code: string;
  language?: string;
  maxHeight?: string;
}

export function CodeBlock({
  code,
  language,
  maxHeight = "200px",
}: CodeBlockProps) {
  const html = useMemo(() => {
    const lang = language && Prism.languages[language] ? language : undefined;
    if (lang) {
      try {
        return Prism.highlight(code, Prism.languages[lang], lang);
      } catch (err) {
        console.warn("[CodeBlock] Prism highlight failed for language:", lang, err);
        return null;
      }
    }
    return null;
  }, [code, language]);

  return (
    <div
      className="rounded overflow-auto bg-[var(--bg-primary)] p-3"
      style={{ maxHeight }}
    >
      {html ? (
        <pre className="text-xs font-mono whitespace-pre-wrap m-0">
          <code dangerouslySetInnerHTML={{ __html: html }} />
        </pre>
      ) : (
        <pre className="text-xs text-[var(--text-secondary)] font-mono whitespace-pre-wrap m-0">
          {code}
        </pre>
      )}
    </div>
  );
}
