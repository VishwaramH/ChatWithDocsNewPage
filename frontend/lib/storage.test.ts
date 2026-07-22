import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createChat, deleteChat, getChat, listChats, saveChatMessages } from "./storage";

beforeEach(() => {
  window.localStorage.clear();
});

describe("createChat", () => {
  it("creates a chat with an empty message list and a title from the first question", () => {
    const chat = createChat("How much is the equipment stipend?");

    expect(chat.title).toBe("How much is the equipment stipend?");
    expect(chat.messages).toEqual([]);
    expect(chat.id).toBeTruthy();
  });

  it("truncates long questions to a short title", () => {
    const longQuestion = "a".repeat(100);
    const chat = createChat(longQuestion);

    expect(chat.title.length).toBeLessThan(longQuestion.length);
    expect(chat.title.endsWith("…")).toBe(true);
  });

  it("persists the chat so it shows up in listChats", () => {
    const chat = createChat("Hi");

    const chats = listChats();
    expect(chats).toHaveLength(1);
    expect(chats[0].id).toBe(chat.id);
  });
});

describe("listChats", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the most recently updated chat first", () => {
    // Sorting is by `updatedAt`, an ISO timestamp with millisecond resolution —
    // on a fast machine, two real `new Date()` calls in the same test can land
    // in the same millisecond and make the ordering assertion flaky. Fake
    // timers make the three timestamps here deterministic instead.
    vi.useFakeTimers();

    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const first = createChat("First question");

    vi.setSystemTime(new Date("2026-01-01T00:00:01.000Z"));
    const second = createChat("Second question");

    // Bump "first" so it's now the most recently updated.
    vi.setSystemTime(new Date("2026-01-01T00:00:02.000Z"));
    saveChatMessages(first.id, [{ id: "m1", role: "user", text: "follow-up" }]);

    const chats = listChats();
    expect(chats[0].id).toBe(first.id);
    expect(chats[1].id).toBe(second.id);
  });
});

describe("getChat", () => {
  it("returns undefined for an id that doesn't exist", () => {
    expect(getChat("nonexistent")).toBeUndefined();
  });

  it("returns the matching chat", () => {
    const chat = createChat("Hi");
    expect(getChat(chat.id)?.id).toBe(chat.id);
  });
});

describe("saveChatMessages", () => {
  it("updates the messages for an existing chat", () => {
    const chat = createChat("Hi");
    const messages = [
      { id: "m1", role: "user" as const, text: "Hi" },
      { id: "m2", role: "assistant" as const, text: "Hello!" },
    ];

    saveChatMessages(chat.id, messages);

    expect(getChat(chat.id)?.messages).toEqual(messages);
  });

  it("does nothing when the chat id doesn't exist", () => {
    saveChatMessages("nonexistent", [{ id: "m1", role: "user", text: "Hi" }]);
    expect(listChats()).toHaveLength(0);
  });
});

describe("deleteChat", () => {
  it("removes the chat so it no longer appears in listChats", () => {
    const chat = createChat("Hi");
    expect(listChats()).toHaveLength(1);

    deleteChat(chat.id);

    expect(listChats()).toHaveLength(0);
    expect(getChat(chat.id)).toBeUndefined();
  });

  it("leaves other chats untouched", () => {
    const keep = createChat("Keep me");
    const remove = createChat("Remove me");

    deleteChat(remove.id);

    expect(listChats().map((c) => c.id)).toEqual([keep.id]);
  });
});
