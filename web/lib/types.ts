/**
 * Shared types and constants used by both the server (lib/, app/api/) and the
 * client components. Keep this file dependency-free so it can be imported
 * anywhere (including the browser bundle).
 */

/** The model the agent talks to — shown in the composer and used by the API. */
export const MODEL = "gpt-5-mini";

/** An agent activity row rendered alongside / above an assistant reply. */
export type AgentEvent =
  | { type: "tool_call"; id: string; name: string; args: unknown }
  | { type: "approval_request"; id: string; command: string }
  | { type: "approval_result"; id: string; command: string; approved: boolean }
  | { type: "error"; message: string };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Tool calls / approvals / errors that happened during an assistant turn. */
  events?: AgentEvent[];
  createdAt: number;
};

export type ConversationSummary = {
  id: string;
  title: string;
  updatedAt: number;
};

export type Conversation = ConversationSummary & {
  createdAt: number;
  messages: ChatMessage[];
};

/** Server-sent events streamed from POST /api/chat. */
export type StreamEvent =
  | { type: "start"; id: string; title: string }
  | { type: "delta"; text: string }
  | { type: "event"; event: AgentEvent }
  | { type: "done"; id: string; title: string };
