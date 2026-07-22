"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Feedback } from "@/lib/types";
import { askQuestion } from "@/lib/api";
import { createChat, getChat, saveChatMessages } from "@/lib/storage";
import MessageBubble from "./MessageBubble";
import LoadingSkeleton from "./LoadingSkeleton";
import Snackbar from "./Snackbar";

interface ChatPanelProps {
  hasDocuments: boolean;
  activeChatId: string | null;
  chatTitle: string;
  onChatCreated: (id: string) => void;
  onChatUpdated: () => void;
}

export default function ChatPanel({
  hasDocuments,
  activeChatId,
  chatTitle,
  onChatCreated,
  onChatUpdated,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSnackbar, setShowSnackbar] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const syncedChatIdRef = useRef<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Reload messages when the user switches to a different (or new/blank) chat.
  // Skipped when this component itself just created/updated the active chat,
  // so a freshly-sent message isn't wiped by a redundant reload.
  useEffect(() => {
    if (activeChatId === syncedChatIdRef.current) return;
    syncedChatIdRef.current = activeChatId;
    if (activeChatId === null) {
      setMessages([]);
    } else {
      setMessages(getChat(activeChatId)?.messages ?? []);
    }
  }, [activeChatId]);

  function persist(chatId: string, updated: ChatMessage[]) {
    if (syncedChatIdRef.current === chatId) setMessages(updated);
    saveChatMessages(chatId, updated);
    onChatUpdated();
  }

  async function handleSend() {
    const question = input.trim();
    if (!question || loading) return;

    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", text: question };
    const messagesWithUser = [...messages, userMessage];
    setMessages(messagesWithUser);
    setInput("");
    setLoading(true);
    setShowSnackbar(true);

    let chatId = activeChatId;
    if (!chatId) {
      const newChat = createChat(question);
      chatId = newChat.id;
      syncedChatIdRef.current = chatId;
      onChatCreated(chatId);
    }
    const requestChatId = chatId;

    try {
      const response = await askQuestion(question);
      persist(requestChatId, [
        ...messagesWithUser,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: response.answer,
          sources: response.sources,
          grounded: response.grounded,
          is_smalltalk: response.is_smalltalk,
        },
      ]);
    } catch (err) {
      persist(requestChatId, [
        ...messagesWithUser,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: err instanceof Error ? err.message : "Something went wrong.",
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      setShowSnackbar(false);
    }
  }

  function handleFeedback(messageId: string, feedback: Feedback) {
    const chatId = syncedChatIdRef.current;
    if (!chatId) return;
    const updated = messages.map((m) =>
      m.id === messageId ? { ...m, feedback: m.feedback === feedback ? undefined : feedback } : m
    );
    persist(chatId, updated);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <section className="flex h-full flex-1 flex-col bg-slate-50">
      {showSnackbar && (
        <Snackbar
          message="Generating an answer — local models can take a little while. Feel free to keep browsing."
          onDismiss={() => setShowSnackbar(false)}
        />
      )}

      <div className="flex items-center border-b border-slate-200 bg-white px-6 py-3">
        <h2 className="truncate text-sm font-semibold text-slate-700">{chatTitle}</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-2xl">
              💬
            </div>
            <p className="text-lg font-medium text-slate-500">
              {hasDocuments ? "Ask a question about your documents" : "Upload a document to begin"}
            </p>
            <p className="mt-1 max-w-sm text-sm">
              Answers are generated only from what your documents actually say, with sources cited.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} onFeedback={(f) => handleFeedback(m.id, f)} />
            ))}
            {loading && <LoadingSkeleton />}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-end gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={hasDocuments ? "Ask a question…" : "Upload a document first…"}
            disabled={!hasDocuments || loading}
            rows={1}
            className="max-h-40 flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-400"
          />
          <button
            onClick={handleSend}
            disabled={!hasDocuments || loading || !input.trim()}
            className="rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            Send
          </button>
        </div>
      </div>
    </section>
  );
}
