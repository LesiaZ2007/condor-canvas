import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import type { Board, Tab } from "@/model/types";
import { applyRemote, boardStore, createBoard, resetStore, setActiveTab, tabToShow } from "@/store/boardStore";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("@/persist/bootstrap", () => ({ initApp: () => Promise.resolve(), ensureTabLoaded: () => Promise.resolve() }));
vi.mock("@/history/store", () => ({ snapshotOnOpen: () => Promise.resolve() }));
vi.mock("@/items/linkPreview", () => ({ enrichPending: () => Promise.resolve() }));
vi.mock("@/canvas/Canvas", () => ({ Canvas: ({ tabId }: { tabId: string }) => <div data-testid="canvas">{tabId}</div> }));

import { BoardView } from "@/ui/BoardView";

beforeEach(() => resetStore());

describe("tabToShow", () => {
  it("keeps the current tab when it's on the board, else picks the board's first tab", () => {
    const b = createBoard("Kestrel");
    expect(tabToShow(boardStore.getState(), b.id)).toBe(b.tabOrder[0]);
    setActiveTab("elsewhere");
    expect(tabToShow(boardStore.getState(), b.id)).toBe(b.tabOrder[0]);
    expect(tabToShow(boardStore.getState(), "missing")).toBeNull();
  });
});

describe("BoardView", () => {
  it("shows the canvas for a board that arrives by sync after the page opened", async () => {
    render(<BoardView boardId="b1" />);
    await act(async () => {});
    expect(screen.getByText(/isn.t on this device/)).toBeTruthy();

    const tab: Tab = { id: "t1", boardId: "b1", name: "Main", camera: { x: 0, y: 0, zoom: 1 } };
    const board = { ...createBoard("Synced"), id: "b1", tabOrder: ["t1"] } as Board;
    resetStore();
    await act(async () => { applyRemote([{ t: "putBoard", board }, { t: "putTab", tab }]); });

    expect(boardStore.getState().activeTabId).toBe("t1");
    expect(screen.getByTestId("canvas").textContent).toBe("t1");
  });
});
