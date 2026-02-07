/**
 * MarkdownRenderer - Renders markdown content using react-markdown.
 *
 * Integrates with the existing CodeBlock component for fenced code blocks
 * and applies v3 warm muted palette styling to all markdown elements.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { CodeBlock } from "./CodeBlock";

/** Error boundary that falls back to raw text when markdown rendering fails. */
class MarkdownErrorBoundary extends Component<
  { fallback: string; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[MarkdownRenderer] Render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="text-[13px] leading-[1.5] text-[var(--text-primary)] whitespace-pre-wrap">
          {this.props.fallback}
        </div>
      );
    }
    return this.props.children;
  }
}

interface MarkdownRendererProps {
  content: string;
}

/** Flag set by pre() to signal that code() is rendering a block-level element. */
let insidePre = false;

const components: Components = {
  code({ className, children }) {
    const match = /language-(\w+)/.exec(className || "");
    const code = String(children).replace(/\n$/, "");

    // Block code with language
    if (match) {
      return <CodeBlock code={code} language={match[1]} maxHeight="300px" />;
    }

    // Block code without language (fenced block detected via pre parent)
    if (insidePre) {
      return <CodeBlock code={code} maxHeight="300px" />;
    }

    // Inline code
    return (
      <code className="px-1 py-0.5 rounded bg-[var(--bg-primary)] text-[var(--accent-primary)] text-[12px] font-mono">
        {children}
      </code>
    );
  },

  // Fenced code blocks are wrapped in <pre><code>. Set flag so code()
  // can distinguish block from inline, then render children directly.
  pre({ children }) {
    insidePre = true;
    const result = <>{children}</>;
    insidePre = false;
    return result;
  },

  // Paragraphs
  p({ children }) {
    return <p className="mb-2 last:mb-0">{children}</p>;
  },

  // Headings
  h1({ children }) {
    return (
      <h1 className="text-base font-bold text-[var(--text-primary)] mt-3 mb-1.5 first:mt-0">
        {children}
      </h1>
    );
  },
  h2({ children }) {
    return (
      <h2 className="text-[14px] font-bold text-[var(--text-primary)] mt-3 mb-1 first:mt-0">
        {children}
      </h2>
    );
  },
  h3({ children }) {
    return (
      <h3 className="text-[13px] font-semibold text-[var(--text-primary)] mt-2 mb-1 first:mt-0">
        {children}
      </h3>
    );
  },

  // Lists
  ul({ children }) {
    return <ul className="list-disc pl-5 mb-2 last:mb-0 space-y-0.5">{children}</ul>;
  },
  ol({ children }) {
    return <ol className="list-decimal pl-5 mb-2 last:mb-0 space-y-0.5">{children}</ol>;
  },
  li({ children }) {
    return <li className="text-[var(--text-primary)]">{children}</li>;
  },

  // Links
  a({ href, children }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[var(--accent-primary)] hover:underline"
      >
        {children}
      </a>
    );
  },

  // Blockquotes
  blockquote({ children }) {
    return (
      <blockquote className="border-l-2 border-[var(--accent-primary)] pl-3 my-2 text-[var(--text-secondary)] italic">
        {children}
      </blockquote>
    );
  },

  // Horizontal rule
  hr() {
    return <hr className="border-[var(--border-color)] my-3" />;
  },

  // Bold / Italic
  strong({ children }) {
    return <strong className="font-semibold text-[var(--text-primary)]">{children}</strong>;
  },
  em({ children }) {
    return <em className="italic">{children}</em>;
  },

  // Tables (GFM)
  table({ children }) {
    return (
      <div className="overflow-x-auto my-2">
        <table className="text-[12px] border-collapse w-full">{children}</table>
      </div>
    );
  },
  thead({ children }) {
    return <thead className="border-b border-[var(--border-color)]">{children}</thead>;
  },
  th({ children }) {
    return (
      <th className="text-left px-2 py-1 font-semibold text-[var(--text-secondary)]">
        {children}
      </th>
    );
  },
  td({ children }) {
    return (
      <td className="px-2 py-1 border-b border-[var(--border-color)]/50 text-[var(--text-primary)]">
        {children}
      </td>
    );
  },
};

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <MarkdownErrorBoundary fallback={content}>
      <div className="text-[13px] leading-[1.6] text-[var(--text-primary)] markdown-content">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {content}
        </ReactMarkdown>
      </div>
    </MarkdownErrorBoundary>
  );
}
