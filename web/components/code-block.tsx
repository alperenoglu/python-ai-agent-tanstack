"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

interface CodeBlockProps {
  code: string;
  lang: string;
}

/** Fenced code block with a `</> lang` header and copy / share buttons. */
export default function CodeBlock({ code, lang }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context); ignore.
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#2a2a2a] bg-[#0d0d0d]">
      <div className="flex items-center justify-between border-b border-[#2a2a2a] px-4 py-1.5">
        <span className="flex items-center gap-1.5 text-xs text-[#8e8e8e]">
          <span className="font-mono">&lt;/&gt;</span>
          {lang}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="Share"
            aria-label="Share code"
            className="rounded-md p-1.5 text-[#8e8e8e] transition-colors hover:bg-[#1f1f1f] hover:text-[#ececec]"
          >
            <Share2 size={14} />
          </button>
          <button
            type="button"
            onClick={copy}
            title="Copy code"
            aria-label="Copy code"
            className="rounded-md p-1.5 text-[#8e8e8e] transition-colors hover:bg-[#1f1f1f] hover:text-[#ececec]"
          >
            {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-[#d4d4d4]">
        {code}
      </pre>
    </div>
  );
}
