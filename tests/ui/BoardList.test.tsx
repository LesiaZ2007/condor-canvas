import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("@/persist/bootstrap", () => ({ initApp: () => Promise.resolve() }));
vi.mock("@/ui/SyncPanel", () => ({ SyncButton: () => null }));
vi.mock("@/ui/MoveCard", () => ({ MoveCard: () => null }));

import { boardStore, createBoard, resetStore } from "@/store/boardStore";
import { BoardList } from "@/ui/BoardList";

describe("BoardList delete board flow", () => {
  beforeEach(() => resetStore());

  it("asks for confirmation and deletes the chosen board when confirmed", async () => {
    const keep = createBoard("Keep me");
    const drop = createBoard("Drop me");
    render(<BoardList />);
    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: "Delete board Drop me" }));
    expect(screen.getByText("Delete board?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(boardStore.getState().boards[drop.id]).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Delete board Drop me" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(boardStore.getState().boards[drop.id]).toBeUndefined();
    expect(boardStore.getState().boards[keep.id]).toBeDefined();
  });
});
