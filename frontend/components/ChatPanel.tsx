"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Feedback } from "@/lib/types";
import { askQuestion } from "@/lib/api";
import { createChat, getChat, saveChatMessages } from "@/lib/storage";
import MessageBubble from "./MessageBubble";
import LoadingSkeleton from "./LoadingSkeleton";
import Snackbar from "./Snackbar";
import { SendIcon, SparkleIcon, StopIcon } from "./icons";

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
  const abortControllerRef = useRef<AbortController | null>(null);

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

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await askQuestion(question, controller.signal);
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
      const wasStopped = err instanceof DOMException && err.name === "AbortError";
      persist(requestChatId, [
        ...messagesWithUser,
        wasStopped
          ? { id: crypto.randomUUID(), role: "assistant", text: "Stopped generating.", stopped: true }
          : {
              id: crypto.randomUUID(),
              role: "assistant",
              text: err instanceof Error ? err.message : "Something went wrong.",
              error: true,
            },
      ]);
    } finally {
      setLoading(false);
      setShowSnackbar(false);
      abortControllerRef.current = null;
    }
  }

  function handleStop() {
    abortControllerRef.current?.abort();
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
    <section className="flex h-full flex-1 flex-col bg-zinc-50">
      {showSnackbar && (
        <Snackbar
          message="Generating an answer — local models can take a little while. Hit the stop button below if you'd rather not wait."
          onDismiss={() => setShowSnackbar(false)}
        />
      )}

      <div className="flex items-center border-b border-zinc-200 bg-white/80 px-6 py-3.5 backdrop-blur-sm">
        <h2 className="truncate text-[13px] font-semibold text-zinc-700">{chatTitle}</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-zinc-400">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-100 to-brand-50 text-brand-500 shadow-soft">
              <SparkleIcon className="h-6 w-6" />
            </div>
            <p className="text-lg font-semibold text-zinc-600">
              {hasDocuments ? "Ask a question about your documents" : "Upload a document to begin"}
            </p>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
              Answers are generated only from what your documents actually say, with sources cited.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} onFeedback={(f) => handleFeedback(m.id, f)} />
            ))}
            {loading && <LoadingSkeleton />}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="border-t border-zinc-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-soft transition-shadow focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={hasDocuments ? "Ask a question…" : "Upload a document first…"}
            disabled={!hasDocuments || loading}
            rows={1}
            className="max-h-40 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-zinc-800 outline-none placeholder:text-zinc-400 disabled:text-zinc-400"
          />
          <button
            onClick={loading ? handleStop : handleSend}
            disabled={!hasDocuments || (!loading && !input.trim())}
            aria-label={loading ? "Stop generating" : "Send message"}
            className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none ${
              loading ? "bg-zinc-700 hover:bg-zinc-800" : "bg-brand-500 hover:bg-brand-600"
            }`}
          >
            {loading ? <StopIcon /> : <SendIcon />}
          </button>
        </div>
      </div>
    </section>
  );
}
