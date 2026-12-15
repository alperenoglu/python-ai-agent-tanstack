"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  MoreHorizontal,
  Pencil,
  SquarePen,
  Trash2,
} from "lucide-react";

import type { ConversationSummary } from "@/lib/types";

interface SidebarProps {
  conversations: ConversationSummary[];
  activeId: string | null;
  onNewChat: () => void;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

export default function Sidebar({
  conversations,
  activeId,
  onNewChat,
  onOpen,
  onRename,
  onDelete,
}: SidebarProps) {
  const [recentsOpen, setRecentsOpen] = useState(true);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Close the "..." menu on any click outside of it.
  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuId]);

  const startRename = (conversation: ConversationSummary) => {
    setRenamingId(conversation.id);
    setRenameValue(conversation.title);
  };

  const commitRename = () => {
    if (renamingId === null) return;
    const title = renameValue.trim();
    setRenamingId(null);
    if (title) onRename(renamingId, title);
  };

  return (
    <aside className="hidden w-[260px] shrink-0 flex-col bg-[#0d0d0d] px-3 py-3 md:flex">
      <nav className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={onNewChat}
          className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-[#ececec] transition-colors ${
            activeId === null ? "bg-[#212121]" : "hover:bg-[#1f1f1f]"
          }`}
        >
          <SquarePen size={18} strokeWidth={1.8} />
          New chat
        </button>
      </nav>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          onClick={() => setRecentsOpen((open) => !open)}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#8e8e8e] transition-colors hover:bg-[#1f1f1f] hover:text-[#ececec]"
          aria-expanded={recentsOpen}
        >
          <ChevronRight
            size={14}
            className={`transition-transform ${recentsOpen ? "rotate-90" : ""}`}
          />
          Recents
        </button>

        {recentsOpen && (
          <div className="mt-1 flex-1 overflow-y-auto pr-0.5">
            {conversations.length === 0 ? (
              <p className="px-2.5 py-1.5 text-xs text-[#6b6b6b]">No chats yet</p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {conversations.map((conversation) => (
                  <li key={conversation.id} className="relative">
                    {renamingId === conversation.id ? (
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") commitRename();
                          if (event.key === "Escape") setRenamingId(null);
                        }}
                        onBlur={commitRename}
                        aria-label="Rename conversation"
                        className="w-full rounded-lg border border-[#3a3a3a] bg-[#141414] px-2.5 py-2 text-sm text-[#ececec] outline-none focus:border-[#4a4a4a]"
                      />
                    ) : (
                      <div className="group flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpen(conversation.id)}
                          className={`min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                            conversation.id === activeId
                              ? "bg-[#212121] text-white"
                              : "text-[#ececec] hover:bg-[#1f1f1f]"
                          }`}
                          title={conversation.title}
                        >
                          {conversation.title}
                        </button>
                        <button
                          type="button"
                          title="More options"
                          aria-label={`More options for ${conversation.title}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setMenuId((current) =>
                              current === conversation.id ? null : conversation.id,
                            );
                          }}
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8e8e8e] transition-opacity hover:bg-[#232323] hover:text-[#ececec] ${
                            menuId === conversation.id
                              ? "opacity-100"
                              : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                          }`}
                        >
                          <MoreHorizontal size={15} />
                        </button>

                        {menuId === conversation.id && (
                          <div className="absolute right-0 top-9 z-30 w-36 overflow-hidden rounded-xl border border-[#2f2f2f] bg-[#141414] py-1 shadow-2xl">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setMenuId(null);
                                startRename(conversation);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-[#ececec] transition-colors hover:bg-[#232323]"
                            >
                              <Pencil size={14} />
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setMenuId(null);
                                onDelete(conversation.id);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-red-400 transition-colors hover:bg-[#232323]"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
