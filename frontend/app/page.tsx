"use client";

import { useCallback, useEffect, useState } from "react";
import type { Chat, DocumentInfo } from "@/lib/types";
import { listDocuments } from "@/lib/api";
import { deleteChat, listChats } from "@/lib/storage";
import Sidebar from "@/components/Sidebar";
import ChatPanel from "@/components/ChatPanel";

export default function Home() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const refreshDocuments = useCallback(async () => {
    try {
      const docs = await listDocuments();
      setDocuments(docs);
    } catch {
      // Backend may still be warming up; the empty-state UI covers this.
    } finally {
      setLoaded(true);
    }
  }, []);

  const refreshChats = useCallback(() => {
    setChats(listChats());
  }, []);

  useEffect(() => {
    refreshDocuments();
    refreshChats();
  }, [refreshDocuments, refreshChats]);

  function handleDeleteChat(id: string) {
    deleteChat(id);
    if (id === activeChatId) setActiveChatId(null);
    refreshChats();
  }

  function handleChatCreated(id: string) {
    setActiveChatId(id);
    refreshChats();
  }

  const chatTitle = chats.find((c) => c.id === activeChatId)?.title ?? "New chat";

  return (
    <main className="flex h-screen">
      <Sidebar
        documents={documents}
        onDocumentsChange={refreshDocuments}
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={setActiveChatId}
        onNewChat={() => setActiveChatId(null)}
        onDeleteChat={handleDeleteChat}
      />
      <ChatPanel
        hasDocuments={loaded && documents.length > 0}
        activeChatId={activeChatId}
        chatTitle={chatTitle}
        onChatCreated={handleChatCreated}
        onChatUpdated={refreshChats}
      />
    </main>
  );
}
