"use client";

import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import CodeBlock from "./code-block";

/**
 * Block code is rendered by the `code` override (language tag or multi-line
 * content); `pre` becomes a pass-through so CodeBlock's <div> never nests
 * inside a <pre>. Everything else gets ChatGPT-like dark styling.
 */
const components: Components = {
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children }) => {
    const text = String(children ?? "");
    const lang = /language-(\w+)/.exec(className ?? "")?.[1];
    const isBlock = Boolean(lang) || text.includes("\n");
    if (isBlock) {
      return <CodeBlock code={text.replace(/\n$/, "")} lang={lang ?? "text"} />;
    }
    return (
      <code className="rounded-md bg-[#1a1a1a] px-1.5 py-0.5 font-mono text-[13px] text-[#e8e8e8]">
        {text}
      </code>
    );
  },
  p: ({ children }) => <p className="my-2 leading-7 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
  h1: ({ children }) => (
    <h1 className="mb-2 mt-5 text-xl font-semibold text-white first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-5 text-lg font-semibold text-white first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-4 text-base font-semibold text-white first:mt-0">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-1.5 mt-4 text-[15px] font-semibold text-white first:mt-0">{children}</h4>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-[#6aa9ff] underline">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-6">{children}</ol>,
  li: ({ children }) => <li className="leading-7">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-[#3a3a3a] pl-4 text-[#b4b4b4]">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-[#2a2a2a] bg-[#141414] px-3 py-1.5 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border border-[#2a2a2a] px-3 py-1.5">{children}</td>,
  hr: () => <hr className="my-4 border-[#2a2a2a]" />,
};

function MarkdownImpl({ content }: { content: string }) {
  return (
    <div className="text-[15px] text-[#ececec]">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

const Markdown = memo(MarkdownImpl);
export default Markdown;
