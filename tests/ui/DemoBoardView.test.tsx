import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

const { initApp, ensureTabLoaded } = vi.hoisted(() => ({
  initApp: vi.fn(() => Promise.resolve()),
  ensureTabLoaded: vi.fn(() => Promise.resolve()),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("@/persist/bootstrap", () => ({ initApp, ensureTabLoaded }));
vi.mock("@/history/store", () => ({ snapshotOnOpen: () => Promise.resolve() }));
vi.mock("@/items/linkPreview", () => ({ enrichPending: () => Promise.resolve() }));
vi.mock("@/canvas/Canvas", () => ({
  Canvas: ({ tabId }: { tabId: string }) => <div data-testid="canvas">{tabId}</div>,
}));

import { buildDemoBoardState, DEMO_BOARD_ID, DEMO_TAB_PLAN, DEMO_TAB_SKETCH } from "@/demo/sampleBoard";
import { resetStore } from "@/store/boardStore";
import { DemoBoardView } from "@/ui/DemoBoardView";

describe("DemoBoardView", () => {
  beforeEach(() => {
    initApp.mockClear();
    ensureTabLoaded.mockClear();
    resetStore();
  });

  it("builds a two-tab sample board with seeded items", () => {
    const state = buildDemoBoardState(1_700_000_000_000);
    expect(state.boards[DEMO_BOARD_ID]?.name).toBe("Weekend trip plan");
    expect(state.boards[DEMO_BOARD_ID]?.tabOrder).toEqual([DEMO_TAB_PLAN, DEMO_TAB_SKETCH]);
    expect(state.activeTabId).toBe(DEMO_TAB_PLAN);
    const items = Object.values(state.items);
    expect(items.some((item) => item.tabId === DEMO_TAB_PLAN)).toBe(true);
    expect(items.some((item) => item.tabId === DEMO_TAB_SKETCH)).toBe(true);
  });

  it("mounts the sample board without touching persistence bootstrap", async () => {
    const view = render(<DemoBoardView />);
    await act(async () => {});

    expect(initApp).not.toHaveBeenCalled();
    expect(ensureTabLoaded).not.toHaveBeenCalled();
    expect(screen.getByTestId("canvas").textContent).toBe(DEMO_TAB_PLAN);
    expect(screen.getByText("Demo · local only")).toBeTruthy();

    view.unmount();
  });
});
