"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  FileText,
  FolderOpen,
  MoreHorizontal,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Wrench,
  X,
  XCircle,
} from "lucide-react";

import Markdown from "./markdown";
import type { AgentEvent, ChatMessage } from "@/lib/types";

const TOOL_ICONS: Record<string, typeof FolderOpen> = {
  list_files: FolderOpen,
  read_file: FileText,
  write_file: FilePlus2,
  run_command: Wrench,
};

function ToolCallRow({ name, args }: { name: string; args: unknown }) {
  const Icon = TOOL_ICONS[name] ?? Wrench;
  let display = "{}";
  try {
    display = JSON.stringify(args ?? {});
  } catch {
    // Non-serializable args; keep the fallback.
  }
  return (
    <div className="flex items-center gap-2 text-[13px] text-[#8e8e8e]">
      <Icon size={14} className="shrink-0" />
      <span className="truncate font-mono">
        {name}
        {display}
      </span>
    </div>
  );
}

function ApprovalCard({
  event,
  resolved,
  onDecide,
}: {
  event: Extract<AgentEvent, { type: "approval_request" }>;
  resolved: Extract<AgentEvent, { type: "approval_result" }> | undefined;
  onDecide?: (id: string, approved: boolean) => void;
}) {
  return (
    <div className="my-1.5 rounded-xl border border-[#2f2f2f] bg-[#0d0d0d] p-3">
      <p className="mb-2 text-xs font-medium text-[#8e8e8e]">
        {resolved ? "Command approval" : "Approve command?"}
      </p>
      <pre className="overflow-x-auto rounded-lg bg-[#141414] px-3 py-2 font-mono text-[13px] leading-6 text-[#d4d4d4]">
        {event.command}
      </pre>
      {resolved ? (
        <p
          className={`mt-2 flex items-center gap-1.5 text-xs ${
            resolved.approved ? "text-green-400" : "text-[#8e8e8e]"
          }`}
        >
          {resolved.approved ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
          {resolved.approved ? "Approved" : "Declined"}
        </p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => onDecide?.(event.id, true)}
            className="flex items-center gap-1.5 rounded-lg bg-[#3b82f6] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#4c8df6]"
          >
            <Check size={13} />
            Approve
          </button>
          <button
            type="button"
            onClick={() => onDecide?.(event.id, false)}
            className="rounded-lg bg-[#2a2a2a] px-3.5 py-1.5 text-xs font-medium text-[#ececec] transition-colors hover:bg-[#3a3a3a]"
          >
            <X size={13} className="mr-1 inline" />
            Deny
          </button>
        </div>
      )}
    </div>
  );
}

function EventRow({
  event,
  events,
  onDecide,
}: {
  event: AgentEvent;
  events: AgentEvent[];
  onDecide?: (id: string, approved: boolean) => void;
}) {
  switch (event.type) {
    case "tool_call":
      return <ToolCallRow name={event.name} args={event.args} />;
    case "approval_request": {
      const resolved = events.find(
        (candidate) =>
          candidate.type === "approval_result" && candidate.id === event.id,
      ) as Extract<AgentEvent, { type: "approval_result" }> | undefined;
      return <ApprovalCard event={event} resolved={resolved} onDecide={onDecide} />;
    }
    case "approval_result":
      // Rendered by the matching approval_request card above.
      return null;
    case "error":
      return <p className="my-1 text-sm text-red-400">Error: {event.message}</p>;
    default:
      return null;
  }
}

function MessageActions({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable; ignore.
    }
  };

  const buttonClass =
    "rounded-md p-1 text-[#8e8e8e] transition-colors hover:bg-[#1f1f1f] hover:text-[#ececec]";

  return (
    <div className="mt-2 flex items-center gap-1">
      <button type="button" onClick={copy} title="Copy" aria-label="Copy reply" className={buttonClass}>
        {copied ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
      </button>
      <button type="button" title="Good response" aria-label="Good response" className={buttonClass}>
        <ThumbsUp size={15} />
      </button>
      <button type="button" title="Bad response" aria-label="Bad response" className={buttonClass}>
        <ThumbsDown size={15} />
      </button>
      <button type="button" title="Share" aria-label="Share reply" className={buttonClass}>
        <Share2 size={15} />
      </button>
      <button type="button" title="More" aria-label="More options" className={buttonClass}>
        <MoreHorizontal size={15} />
      </button>
    </div>
  );
}

export function UserBubble({ content }: { content: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl bg-[#2b5278] px-4 py-2.5 text-[15px] leading-6 text-white">
        {content}
      </div>
    </div>
  );
}

export function AssistantMessage({
  content,
  events,
  streaming = false,
  onDecide,
}: {
  content: string;
  events?: AgentEvent[];
  streaming?: boolean;
  onDecide?: (id: string, approved: boolean) => void;
}) {
  return (
    <div>
      {events && events.length > 0 && (
        <div className="mb-3 flex flex-col gap-2 rounded-xl border border-[#232323] bg-[#0a0a0a] px-3 py-2.5">
          {events.map((event, index) => (
            <EventRow key={index} event={event} events={events} onDecide={onDecide} />
          ))}
        </div>
      )}
      {content ? (
        <>
          <Markdown content={content} />
          {streaming && (
            <span className="ml-0.5 inline-block h-4 w-2 animate-pulse rounded-sm bg-[#ececec] align-middle" />
          )}
          {!streaming && <MessageActions content={content} />}
        </>
      ) : streaming ? (
        <div className="flex items-center gap-1.5 py-1">
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#8e8e8e] [animation-delay:-0.2s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#8e8e8e] [animation-delay:-0.1s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#8e8e8e]" />
        </div>
      ) : null}
    </div>
  );
}

export function Message({
  message,
  onDecide,
}: {
  message: ChatMessage;
  onDecide?: (id: string, approved: boolean) => void;
}) {
  if (message.role === "user") {
    return <UserBubble content={message.content} />;
  }
  return (
    <AssistantMessage
      content={message.content}
      events={message.events}
      onDecide={onDecide}
    />
  );
}
