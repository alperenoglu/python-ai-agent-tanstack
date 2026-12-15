"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { AssistantMessage, Message } from "./chat-message";
import type { AgentEvent, ChatMessage } from "@/lib/types";

export interface LiveTurn {
  streaming: boolean;
  content: string;
  events: AgentEvent[];
}

interface ChatViewProps {
  messages: ChatMessage[];
  live: LiveTurn;
  composer: ReactNode;
  onApprove: (id: string, approved: boolean) => void;
}

/**
 * Scrollable transcript plus the bottom composer (passed in as a node so the
 * page can reuse the same Composer on the empty state). Sticks to the bottom
 * while streaming unless the user scrolls up; shows a jump-to-bottom button
 * when they have.
 */
export default function ChatView({ messages, live, composer, onApprove }: ChatViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const [showJump, setShowJump] = useState(false);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = distance < 120;
    setShowJump(distance > 300);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, live.content, live.events.length]);

  const jumpToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const showLive = live.streaming || live.content !== "" || live.events.length > 0;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} onScroll={handleScroll} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-7 px-4 pb-10 pt-8">
          {messages.map((message) => (
            <Message key={message.id} message={message} onDecide={onApprove} />
          ))}
          {showLive && (
            <AssistantMessage
              content={live.content}
              events={live.events}
              streaming={live.streaming}
              onDecide={onApprove}
            />
          )}
        </div>
      </div>

      {showJump && (
        <button
          type="button"
          onClick={jumpToBottom}
          title="Scroll to bottom"
          aria-label="Scroll to bottom"
          className="absolute bottom-[150px] left-1/2 z-10 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-[#3a3a3a] bg-[#0d0d0d] text-[#ececec] shadow-lg transition-colors hover:bg-[#1a1a1a]"
        >
          <ChevronDown size={17} />
        </button>
      )}

      <div className="relative shrink-0">
        <div className="pointer-events-none absolute -top-12 h-12 w-full bg-gradient-to-t from-black to-transparent" />
        <div className="bg-black px-4 pb-4 pt-2">
          <div className="mx-auto max-w-3xl">{composer}</div>
        </div>
      </div>
    </div>
  );
}
