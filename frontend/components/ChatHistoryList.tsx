"use client";

import { useEffect, useState } from "react";
import type { Chat } from "@/lib/types";
import ConfirmDialog from "./ConfirmDialog";
import Snackbar from "./Snackbar";
import { PlusIcon, SearchIcon, TrashIcon } from "./icons";

const SUCCESS_SNACKBAR_MS = 4000;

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
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const filteredChats = search.trim()
    ? chats.filter((c) => c.title.toLowerCase().includes(search.trim().toLowerCase()))
    : chats;

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), SUCCESS_SNACKBAR_MS);
    return () => clearTimeout(timer);
  }, [successMessage]);

  function confirmDelete() {
    if (!pendingDelete) return;
    onDeleteChat(pendingDelete.id);
    setSuccessMessage(`"${pendingDelete.title}" deleted successfully.`);
    setPendingDelete(null);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden px-4 py-3">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Chats ({chats.length})
        </h2>
        <button
          onClick={onNewChat}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50"
        >
          <PlusIcon /> New
        </button>
      </div>

      {chats.length > 0 && (
        <div className="relative mb-2.5">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats…"
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-2 text-xs text-zinc-700 outline-none transition-colors focus:border-brand-400 focus:bg-white focus:ring-1 focus:ring-brand-100"
          />
        </div>
      )}

      {chats.length === 0 ? (
        <p className="text-sm text-zinc-400">
          Your conversations will appear here so you can come back to them later.
        </p>
      ) : filteredChats.length === 0 ? (
        <p className="text-sm text-zinc-400">No chats match &quot;{search}&quot;.</p>
      ) : (
        <ul className="flex-1 space-y-1 overflow-y-auto">
          {filteredChats.map((chat) => {
            const isActive = chat.id === activeChatId;
            return (
              <li key={chat.id}>
                <div
                  className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 text-sm transition-colors ${
                    isActive ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  <button
                    onClick={() => onSelectChat(chat.id)}
                    className="min-w-0 flex-1 truncate text-left"
                    title={chat.title}
                  >
                    <span className="block truncate font-medium">{chat.title}</span>
                    <span className="block text-xs text-zinc-400">
                      {relativeTime(chat.updatedAt)}
                    </span>
                  </button>
                  <button
                    onClick={() => setPendingDelete(chat)}
                    aria-label={`Delete chat: ${chat.title}`}
                    className="rounded-lg p-1.5 text-zinc-300 opacity-0 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                  >
                    <TrashIcon />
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

      {successMessage && (
        <Snackbar message={successMessage} variant="success" onDismiss={() => setSuccessMessage(null)} />
      )}
    </div>
  );
}
