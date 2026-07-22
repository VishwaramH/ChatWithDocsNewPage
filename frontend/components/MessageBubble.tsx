"use client";

import { useState } from "react";
import type { ChatMessage, Feedback } from "@/lib/types";
import { CopyIcon, SparkleIcon, ThumbDownIcon, ThumbUpIcon } from "./icons";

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
    <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-semibold text-white shadow-soft">
      U
    </div>
  ) : (
    <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 shadow-soft">
      <SparkleIcon className="h-3.5 w-3.5" />
    </div>
  );

  const bubble = (
    <div
      className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-soft ${
        isUser
          ? "bg-gradient-to-br from-brand-500 to-brand-600 text-white"
          : message.error
            ? "border border-red-200 bg-red-50 text-red-700"
            : message.stopped
              ? "border border-dashed border-zinc-300 bg-zinc-50 italic text-zinc-500"
              : "border border-zinc-200 bg-white text-zinc-800"
      }`}
    >
      <p className="whitespace-pre-wrap">{message.text}</p>

      {!isUser && message.sources && message.sources.length > 0 && (
        <div className="mt-3 border-t border-zinc-100 pt-2">
          <button
            onClick={() => setShowSources((v) => !v)}
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            {showSources ? "Hide" : "Show"} sources ({message.sources.length})
          </button>
          {showSources && (
            <ul className="mt-2 space-y-2">
              {message.sources.map((source, idx) => (
                <li
                  key={`${source.document_id}-${source.chunk_index}-${idx}`}
                  className="rounded-lg bg-zinc-50 p-2.5 text-xs text-zinc-600"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-700">{source.filename}</span>
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] text-zinc-500">
                      similarity {(source.score * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="line-clamp-3 text-zinc-500">{source.text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!isUser && message.grounded === false && !message.error && !message.is_smalltalk && (
        <p className="mt-2 text-xs italic text-zinc-400">No matching content found.</p>
      )}

      {!isUser && !message.stopped && (
        <div className="mt-3 flex items-center gap-0.5 border-t border-zinc-100 pt-2">
          <button
            onClick={() => onFeedback("like")}
            aria-label="Good response"
            aria-pressed={message.feedback === "like"}
            className={`rounded-lg p-1.5 transition-colors hover:bg-zinc-100 ${
              message.feedback === "like" ? "text-brand-600" : "text-zinc-400"
            }`}
          >
            <ThumbUpIcon filled={message.feedback === "like"} />
          </button>
          <button
            onClick={() => onFeedback("dislike")}
            aria-label="Bad response"
            aria-pressed={message.feedback === "dislike"}
            className={`rounded-lg p-1.5 transition-colors hover:bg-zinc-100 ${
              message.feedback === "dislike" ? "text-red-500" : "text-zinc-400"
            }`}
          >
            <ThumbDownIcon filled={message.feedback === "dislike"} />
          </button>
          <button
            onClick={handleCopy}
            aria-label="Copy response"
            className="relative rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
          >
            <CopyIcon />
            {copied && (
              <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-white">
                Copied
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className={`flex animate-fade-in-up items-end gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {avatar}
      {bubble}
    </div>
  );
}
