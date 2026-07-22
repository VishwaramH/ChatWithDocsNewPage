"use client";

import { useState } from "react";
import type { ChatMessage, Feedback } from "@/lib/types";

function ThumbUpIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 10v11M2 10h4v11H2zM7 10l4-7c.6-1 2-1 2.5 0 .3.6.4 1.3.2 2l-1 4h6.3c1.2 0 2.1 1.1 1.9 2.3l-1.4 8A2 2 0 0 1 17.5 21H7" />
    </svg>
  );
}

function ThumbDownIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 14V3M22 14h-4V3h4zM17 14l-4 7c-.6 1-2 1-2.5 0-.3-.6-.4-1.3-.2-2l1-4H5c-1.2 0-2.1-1.1-1.9-2.3l1.4-8A2 2 0 0 1 6.5 3H17" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

interface MessageBubbleProps {
  message: ChatMessage;
  onFeedback: (feedback: Feedback) => void;
}

export default function MessageBubble({ message, onFeedback }: MessageBubbleProps) {
  const [showSources, setShowSources] = useState(false);
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard permissions can fail silently in some browser contexts; not worth surfacing an error for.
    }
  }

  const avatar = isUser ? (
    <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-semibold text-white">
      U
    </div>
  ) : (
    <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-500">
      AI
    </div>
  );

  const bubble = (
    <div
      className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
        isUser
          ? "bg-brand-500 text-white"
          : message.error
            ? "border border-red-200 bg-red-50 text-red-700"
            : "border border-slate-200 bg-white text-slate-800"
      }`}
    >
      <p className="whitespace-pre-wrap">{message.text}</p>

      {!isUser && message.sources && message.sources.length > 0 && (
        <div className="mt-3 border-t border-slate-100 pt-2">
          <button
            onClick={() => setShowSources((v) => !v)}
            className="text-xs font-medium text-brand-600 hover:underline"
          >
            {showSources ? "Hide" : "Show"} sources ({message.sources.length})
          </button>
          {showSources && (
            <ul className="mt-2 space-y-2">
              {message.sources.map((source, idx) => (
                <li
                  key={`${source.document_id}-${source.chunk_index}-${idx}`}
                  className="rounded-md bg-slate-50 p-2 text-xs text-slate-600"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">{source.filename}</span>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] text-slate-500">
                      similarity {(source.score * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="line-clamp-3 text-slate-500">{source.text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!isUser && message.grounded === false && !message.error && !message.is_smalltalk && (
        <p className="mt-2 text-xs italic text-slate-400">No matching content found.</p>
      )}

      {!isUser && (
        <div className="mt-3 flex items-center gap-1 border-t border-slate-100 pt-2">
          <button
            onClick={() => onFeedback("like")}
            aria-label="Good response"
            aria-pressed={message.feedback === "like"}
            className={`rounded p-1.5 transition-colors hover:bg-slate-100 ${
              message.feedback === "like" ? "text-brand-600" : "text-slate-400"
            }`}
          >
            <ThumbUpIcon filled={message.feedback === "like"} />
          </button>
          <button
            onClick={() => onFeedback("dislike")}
            aria-label="Bad response"
            aria-pressed={message.feedback === "dislike"}
            className={`rounded p-1.5 transition-colors hover:bg-slate-100 ${
              message.feedback === "dislike" ? "text-red-500" : "text-slate-400"
            }`}
          >
            <ThumbDownIcon filled={message.feedback === "dislike"} />
          </button>
          <button
            onClick={handleCopy}
            aria-label="Copy response"
            className="relative rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <CopyIcon />
            {copied && (
              <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-white">
                Copied
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className={`flex items-end gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {avatar}
      {bubble}
    </div>
  );
}
