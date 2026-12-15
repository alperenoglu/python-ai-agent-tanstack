import { randomUUID } from "node:crypto";
import type { ModelMessage } from "@tanstack/ai";
import type { NextRequest } from "next/server";

import { hasApiKey, runAgentTurn } from "@/lib/agent";
import { appendMessage, getConversation } from "@/lib/store";
import type { AgentEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat  { conversationId?, message, think? }
 *
 * Runs one agent turn and streams it back as server-sent events:
 *   start → (delta | event)* → done
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as
    | { conversationId?: string; message?: string; think?: boolean }
    | null;
  const message = body?.message?.trim();

  if (!message) {
    return Response.json({ error: "message is required" }, { status: 400 });
  }
  if (body?.conversationId && !getConversation(body.conversationId)) {
    return Response.json({ error: "unknown conversationId" }, { status: 404 });
  }

  const userMessage = {
    id: randomUUID(),
    role: "user" as const,
    content: message,
    createdAt: Date.now(),
  };
  const conversation = appendMessage(body?.conversationId, userMessage, message);
  const history: ModelMessage[] = conversation.messages.map((entry) => ({
    role: entry.role,
    content: entry.content,
  }));

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          closed = true;
        }
      };

      send({ type: "start", id: conversation.id, title: conversation.title });

      let content = "";
      let events: AgentEvent[] = [];
      try {
        if (!hasApiKey()) {
          throw new Error(
            "OPENAI_API_KEY is not set. Export it (the same key agent.ts uses) and restart `npm run dev`.",
          );
        }
        ({ content, events } = await runAgentTurn(history, Boolean(body?.think), {
          onDelta: (text) => send({ type: "delta", text }),
          onEvent: (event) => send({ type: "event", event }),
          signal: req.signal,
        }));
      } catch (error) {
        // Keep whatever streamed so far, plus the error as an activity row.
        events = [
          ...events,
          { type: "error", message: error instanceof Error ? error.message : String(error) },
        ];
        send({ type: "event", event: events[events.length - 1] });
      } finally {
        if (content || events.length) {
          appendMessage(conversation.id, {
            id: randomUUID(),
            role: "assistant",
            content,
            events,
            createdAt: Date.now(),
          });
        }
        send({ type: "done", id: conversation.id, title: conversation.title });
        closed = true;
        try {
          controller.close();
        } catch {
          // Client already gone.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
