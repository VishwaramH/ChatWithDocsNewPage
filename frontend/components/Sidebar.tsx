"use client";

import type { Chat, DocumentInfo } from "@/lib/types";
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
    <aside className="flex h-full w-80 flex-shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200/80 px-5 py-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-white">
            C
          </div>
          <h1 className="text-lg font-semibold text-slate-900">Chat With Your Docs</h1>
        </div>
        <p className="mt-2 text-sm text-slate-500">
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
