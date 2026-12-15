"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import ChatView, { type LiveTurn } from "@/components/chat-view";
import Composer from "@/components/composer";
import Sidebar from "@/components/sidebar";
import type {
  ChatMessage,
  Conversation,
  ConversationSummary,
  StreamEvent,
} from "@/lib/types";

const IDLE: LiveTurn = { streaming: false, content: "", events: [] };

export default function Page() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [live, setLive] = useState<LiveTurn>(IDLE);

  const abortRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  const refreshConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const data = (await res.json()) as { conversations: ConversationSummary[] };
        setConversations(data.conversations);
      }
    } catch {
      // Server unreachable; keep the current list.
    }
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  const openConversation = useCallback(async (id: string) => {
    abortRef.current?.abort();
    try {
      const res = await fetch(`/api/conversations/${id}`);
      if (!res.ok) return;
      const { conversation } = (await res.json()) as { conversation: Conversation };
      setActiveId(id);
      setMessages(conversation.messages);
      setLive(IDLE);
    } catch {
      // Ignore load errors; the list stays clickable.
    }
  }, []);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setLive(IDLE);
  }, []);

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      await fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      }).catch(() => undefined);
      refreshConversations();
    },
    [refreshConversations],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      // If the deleted chat is open (or streaming), fall back to a new chat.
      if (activeIdRef.current === id) {
        abortRef.current?.abort();
        setActiveId(null);
        setMessages([]);
        setLive(IDLE);
      }
      await fetch(`/api/conversations/${id}`, { method: "DELETE" }).catch(
        () => undefined,
      );
      refreshConversations();
    },
    [refreshConversations],
  );

  const decideApproval = useCallback(async (id: string, approved: boolean) => {
    try {
      await fetch("/api/chat/approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId: id, approved }),
      });
      // The result arrives as an approval_result event on the chat stream.
    } catch {
      // The SSE stream will surface a timeout if this never got through.
    }
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || live.streaming) return;

      setMessages((prev) => [
        ...prev,
        { id: `local-${Date.now()}`, role: "user", content: trimmed, createdAt: Date.now() },
      ]);
      setLive({ streaming: true, content: "", events: [] });

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeIdRef.current,
            message: trimmed,
          }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`Request failed (${res.status})`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        stream: while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let split: number;
          while ((split = buffer.indexOf("\n\n")) !== -1) {
            const chunk = buffer.slice(0, split);
            buffer = buffer.slice(split + 2);
            for (const line of chunk.split("\n")) {
              if (!line.startsWith("data: ")) continue;
              const event = JSON.parse(line.slice(6)) as StreamEvent;
              switch (event.type) {
                case "start":
                  if (!activeIdRef.current) setActiveId(event.id);
                  break;
                case "delta":
                  setLive((current) => ({
                    ...current,
                    content: current.content + event.text,
                  }));
                  break;
                case "event":
                  setLive((current) => ({
                    ...current,
                    events: [...current.events, event.event],
                  }));
                  break;
                case "done": {
                  // Replace optimistic state with the server's stored copy.
                  try {
                    const res2 = await fetch(`/api/conversations/${event.id}`);
                    if (res2.ok) {
                      const { conversation } = (await res2.json()) as {
                        conversation: Conversation;
                      };
                      setMessages(conversation.messages);
                    }
                  } catch {
                    // Keep the local copy if the refresh fails.
                  }
                  setLive(IDLE);
                  refreshConversations();
                  break stream;
                }
              }
            }
          }
        }
        // Stream ended without a done event (e.g. network drop).
        setLive((current) =>
          current.streaming
            ? {
                ...current,
                streaming: false,
                events: [
                  ...current.events,
                  { type: "error", message: "Connection lost mid-reply." },
                ],
              }
            : current,
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setLive(IDLE); // User switched chats or started a new one.
          return;
        }
        setLive((current) => ({
          streaming: false,
          content: current.content,
          events: [
            ...current.events,
            { type: "error", message: error instanceof Error ? error.message : String(error) },
          ],
        }));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [live.streaming, refreshConversations],
  );

  const chatComposer = <Composer onSubmit={send} disabled={live.streaming} />;

  const isEmpty =
    messages.length === 0 && !live.streaming && live.content === "" && live.events.length === 0;

  return (
    <div className="flex h-dvh overflow-hidden bg-black text-[#ececec]">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onNewChat={newChat}
        onOpen={openConversation}
        onRename={renameConversation}
        onDelete={deleteConversation}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        {isEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 pb-16">
            <h1 className="mb-8 text-center text-[28px] font-normal text-white">
              Ready when you are.
            </h1>
            <div className="w-full max-w-3xl">
              <Composer onSubmit={send} autoFocus />
            </div>
          </div>
        ) : (
          <ChatView
            messages={messages}
            live={live}
            composer={chatComposer}
            onApprove={decideApproval}
          />
        )}
      </main>
    </div>
  );
}
