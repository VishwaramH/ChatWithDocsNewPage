import type { Chat, ChatMessage } from "./types";

const STORAGE_KEY = "chat-with-your-docs:chats";
const MAX_TITLE_LENGTH = 48;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function readAll(): Chat[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(chats: Chat[]): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

function makeTitle(question: string): string {
  const trimmed = question.trim().replace(/\s+/g, " ");
  if (trimmed.length <= MAX_TITLE_LENGTH) return trimmed;
  return `${trimmed.slice(0, MAX_TITLE_LENGTH - 1)}…`;
}

export function listChats(): Chat[] {
  return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getChat(id: string): Chat | undefined {
  return readAll().find((c) => c.id === id);
}

export function createChat(firstQuestion: string): Chat {
  const now = new Date().toISOString();
  const chat: Chat = {
    id: crypto.randomUUID(),
    title: makeTitle(firstQuestion),
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  writeAll([chat, ...readAll()]);
  return chat;
}

export function saveChatMessages(id: string, messages: ChatMessage[]): void {
  const chats = readAll();
  const index = chats.findIndex((c) => c.id === id);
  if (index === -1) return;
  chats[index] = { ...chats[index], messages, updatedAt: new Date().toISOString() };
  writeAll(chats);
}

export function deleteChat(id: string): void {
  writeAll(readAll().filter((c) => c.id !== id));
}
