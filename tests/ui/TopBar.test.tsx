import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { TopBar } from "@/ui/TopBar";
import { addTab, boardStore, createBoard, resetStore, setActiveTab } from "@/store/boardStore";

let boardId: string;
beforeEach(() => {
  resetStore();
  const b = createBoard("Hoopoe");
  boardId = b.id;
  setActiveTab(b.tabOrder[0]);
});

describe("TopBar", () => {
  it("shows the board name and tabs in tabOrder", () => {
    addTab(boardId, "Aesthetic");
    render(<TopBar boardId={boardId} />);
    expect(screen.getByText("Hoopoe")).toBeTruthy();
    const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
    expect(tabs).toEqual(["Main", "Aesthetic"]);
  });

  it("the add button creates a tab and makes it active", () => {
    render(<TopBar boardId={boardId} />);
    fireEvent.click(screen.getByRole("button", { name: "Add tab" }));
    const s = boardStore.getState();
    const order = s.boards[boardId].tabOrder;
    expect(order).toHaveLength(2);
    expect(s.activeTabId).toBe(order[1]);
  });

  it("double-click renames on Enter and cancels on Escape", () => {
    render(<TopBar boardId={boardId} />);
    fireEvent.doubleClick(screen.getByRole("tab", { name: "Main" }));
    const input = screen.getByRole("textbox", { name: "Tab name" });
    fireEvent.change(input, { target: { value: "Mechanisms" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("tab", { name: "Mechanisms" })).toBeTruthy();

    fireEvent.doubleClick(screen.getByRole("tab", { name: "Mechanisms" }));
    const input2 = screen.getByRole("textbox", { name: "Tab name" });
    fireEvent.change(input2, { target: { value: "Nope" } });
    fireEvent.keyDown(input2, { key: "Escape" });
    expect(screen.getByRole("tab", { name: "Mechanisms" })).toBeTruthy();
  });

  it("double-clicking the board name renames the board", () => {
    render(<TopBar boardId={boardId} />);
    fireEvent.doubleClick(screen.getByText("Hoopoe"));
    const input = screen.getByRole("textbox", { name: "Board name" });
    fireEvent.change(input, { target: { value: "Hoopoe automaton" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(boardStore.getState().boards[boardId].name).toBe("Hoopoe automaton");
  });

  it("clicking a tab activates it", () => {
    const t = addTab(boardId, "CAD notes");
    render(<TopBar boardId={boardId} />);
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "CAD notes" })); });
    expect(boardStore.getState().activeTabId).toBe(t.id);
  });
});
