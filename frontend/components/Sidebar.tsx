"use client";

import type { Chat, DocumentInfo } from "@/lib/types";
import { SparkleIcon } from "./icons";
import DocumentPanel from "./DocumentPanel";
import ChatHistoryList from "./ChatHistoryList";

interface SidebarProps {
  documents: DocumentInfo[];
  onDocumentsChange: () => void;
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
}

export default function Sidebar({
  documents,
  onDocumentsChange,
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-80 flex-shrink-0 flex-col border-r border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-soft">
            <SparkleIcon className="h-4 w-4" />
          </div>
          <h1 className="text-[15px] font-bold tracking-tight text-zinc-900">Chat With Your Docs</h1>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          Upload documents and ask questions grounded in their content.
        </p>
      </div>

      <DocumentPanel documents={documents} onDocumentsChange={onDocumentsChange} />

      <ChatHistoryList
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={onSelectChat}
        onNewChat={onNewChat}
        onDeleteChat={onDeleteChat}
      />
    </aside>
  );
}
