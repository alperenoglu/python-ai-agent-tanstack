/**
 * File-backed conversation store. Conversations survive dev-server restarts
 * so the sidebar's "Recents" list keeps showing previous chats.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { ChatMessage, Conversation, ConversationSummary } from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "conversations.json");

let conversations: Conversation[] | undefined;

function load(): Conversation[] {
  if (conversations) return conversations;
  let loaded: Conversation[] = [];
  if (existsSync(DATA_FILE)) {
    try {
      loaded = JSON.parse(readFileSync(DATA_FILE, "utf-8"));
    } catch {
      loaded = [];
    }
  }
  conversations = loaded;
  return conversations;
}

function save(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(conversations ?? [], null, 2), "utf-8");
}

export function listConversations(): ConversationSummary[] {
  return load()
    .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getConversation(id: string): Conversation | undefined {
  return load().find((conversation) => conversation.id === id);
}

/**
 * Append a message to a conversation, creating the conversation when `id` is
 * undefined. The title is taken from the first user message.
 */
export function appendMessage(
  id: string | undefined,
  message: ChatMessage,
  firstUserText?: string,
): Conversation {
  const list = load();
  let conversation = id ? list.find((entry) => entry.id === id) : undefined;

  if (!conversation) {
    conversation = {
      id: randomUUID(),
      title: (firstUserText ?? "New chat").replace(/\s+/g, " ").trim().slice(0, 60) || "New chat",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    list.push(conversation);
  }

  conversation.messages.push(message);
  conversation.updatedAt = Date.now();
  save();
  return conversation;
}

/** Rename a conversation (used by the sidebar "..." menu). */
export function updateConversationTitle(
  id: string,
  title: string,
): Conversation | undefined {
  const conversation = getConversation(id);
  if (!conversation) return undefined;
  conversation.title = title.slice(0, 120);
  save();
  return conversation;
}

/** Delete a conversation; returns false when the id is unknown. */
export function deleteConversation(id: string): boolean {
  const list = load();
  const index = list.findIndex((conversation) => conversation.id === id);
  if (index === -1) return false;
  list.splice(index, 1);
  save();
  return true;
}
