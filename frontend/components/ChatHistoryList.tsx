"use client";

import { useState } from "react";
import type { Chat } from "@/lib/types";
import ConfirmDialog from "./ConfirmDialog";

interface ChatHistoryListProps {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ChatHistoryList({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}: ChatHistoryListProps) {
  const [search, setSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Chat | null>(null);
  const filteredChats = search.trim()
    ? chats.filter((c) => c.title.toLowerCase().includes(search.trim().toLowerCase()))
    : chats;

  function confirmDelete() {
    if (!pendingDelete) return;
    onDeleteChat(pendingDelete.id);
    setPendingDelete(null);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Chats ({chats.length})
        </h2>
        <button
          onClick={onNewChat}
          className="rounded-md px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
        >
          + New
        </button>
      </div>

      {chats.length > 0 && (
        <div className="relative mb-2">
          <svg
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats…"
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-xs text-slate-700 outline-none focus:border-brand-400 focus:bg-white focus:ring-1 focus:ring-brand-100"
          />
        </div>
      )}

      {chats.length === 0 ? (
        <p className="text-sm text-slate-400">
          Your conversations will appear here so you can come back to them later.
        </p>
      ) : filteredChats.length === 0 ? (
        <p className="text-sm text-slate-400">No chats match &quot;{search}&quot;.</p>
      ) : (
        <ul className="flex-1 space-y-1 overflow-y-auto">
          {filteredChats.map((chat) => {
            const isActive = chat.id === activeChatId;
            return (
              <li key={chat.id}>
                <div
                  className={`group flex items-center gap-1 rounded-md px-2 py-2 text-sm transition-colors ${
                    isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <button
                    onClick={() => onSelectChat(chat.id)}
                    className="min-w-0 flex-1 truncate text-left"
                    title={chat.title}
                  >
                    <span className="block truncate font-medium">{chat.title}</span>
                    <span className="block text-xs text-slate-400">
                      {relativeTime(chat.updatedAt)}
                    </span>
                  </button>
                  <button
                    onClick={() => setPendingDelete(chat)}
                    aria-label={`Delete chat: ${chat.title}`}
                    className="rounded p-1 text-slate-300 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                  >
                    &times;
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete chat?"
        message={
          pendingDelete
            ? `"${pendingDelete.title}" and its full message history will be permanently deleted. This can't be undone.`
            : ""
        }
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
