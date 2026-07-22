import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <ConfirmDialog
        open={false}
        title="Delete chat?"
        message="This can't be undone."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("shows the title and message when open", () => {
    render(
      <ConfirmDialog
        open
        title="Delete chat?"
        message="This can't be undone."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText("Delete chat?")).toBeInTheDocument();
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
  });

  it("calls onConfirm when the confirm button is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog open title="Delete?" message="Sure?" onConfirm={onConfirm} onCancel={vi.fn()} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when the Cancel button is clicked", () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog open title="Delete?" message="Sure?" onConfirm={vi.fn()} onCancel={onCancel} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when clicking the backdrop, but not when clicking the dialog card", () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog open title="Delete?" message="Sure?" onConfirm={vi.fn()} onCancel={onCancel} />
    );

    fireEvent.click(screen.getByText("Delete?")); // inside the card
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Delete?").closest("div.fixed") as HTMLElement); // the backdrop itself
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("supports a custom confirm label", () => {
    render(
      <ConfirmDialog
        open
        title="Archive?"
        message="Sure?"
        confirmLabel="Archive"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
  });
});
