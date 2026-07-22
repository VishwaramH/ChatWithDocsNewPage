import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Chat } from "@/lib/types";
import ChatHistoryList from "./ChatHistoryList";

function makeChat(overrides: Partial<Chat>): Chat {
  return {
    id: "id",
    title: "Untitled",
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const CHATS: Chat[] = [
  makeChat({ id: "1", title: "Remote work policy" }),
  makeChat({ id: "2", title: "Equipment stipend amount" }),
  makeChat({ id: "3", title: "Vacation days" }),
];

describe("ChatHistoryList", () => {
  it("shows an empty-state message when there are no chats", () => {
    render(
      <ChatHistoryList
        chats={[]}
        activeChatId={null}
        onSelectChat={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteChat={vi.fn()}
      />
    );

    expect(screen.getByText(/will appear here/i)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Search chats…")).not.toBeInTheDocument();
  });

  it("lists every chat when the search box is empty", () => {
    render(
      <ChatHistoryList
        chats={CHATS}
        activeChatId={null}
        onSelectChat={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteChat={vi.fn()}
      />
    );

    expect(screen.getByText("Remote work policy")).toBeInTheDocument();
    expect(screen.getByText("Equipment stipend amount")).toBeInTheDocument();
    expect(screen.getByText("Vacation days")).toBeInTheDocument();
  });

  it("filters chats by title as the user types", () => {
    render(
      <ChatHistoryList
        chats={CHATS}
        activeChatId={null}
        onSelectChat={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteChat={vi.fn()}
      />
    );

    fireEvent.change(screen.getByPlaceholderText("Search chats…"), { target: { value: "equipment" } });

    expect(screen.getByText("Equipment stipend amount")).toBeInTheDocument();
    expect(screen.queryByText("Remote work policy")).not.toBeInTheDocument();
    expect(screen.queryByText("Vacation days")).not.toBeInTheDocument();
  });

  it("shows a no-match message when the search doesn't match anything", () => {
    render(
      <ChatHistoryList
        chats={CHATS}
        activeChatId={null}
        onSelectChat={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteChat={vi.fn()}
      />
    );

    fireEvent.change(screen.getByPlaceholderText("Search chats…"), { target: { value: "nonexistent" } });

    expect(screen.getByText(/No chats match/)).toBeInTheDocument();
  });

  it("calls onSelectChat when a chat is clicked", () => {
    const onSelectChat = vi.fn();
    render(
      <ChatHistoryList
        chats={CHATS}
        activeChatId={null}
        onSelectChat={onSelectChat}
        onNewChat={vi.fn()}
        onDeleteChat={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText("Vacation days"));
    expect(onSelectChat).toHaveBeenCalledWith("3");
  });

  it("opens a confirm dialog before deleting, and only deletes on confirmation", () => {
    const onDeleteChat = vi.fn();
    render(
      <ChatHistoryList
        chats={CHATS}
        activeChatId={null}
        onSelectChat={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteChat={onDeleteChat}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete chat: Vacation days" }));
    expect(onDeleteChat).not.toHaveBeenCalled();
    expect(screen.getByText("Delete chat?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDeleteChat).toHaveBeenCalledWith("3");
  });

  it("calls onNewChat when the New button is clicked", () => {
    const onNewChat = vi.fn();
    render(
      <ChatHistoryList
        chats={CHATS}
        activeChatId={null}
        onSelectChat={vi.fn()}
        onNewChat={onNewChat}
        onDeleteChat={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /New/ }));
    expect(onNewChat).toHaveBeenCalledTimes(1);
  });
});
