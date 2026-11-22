import { beforeEach, describe, expect, it } from "vitest";
import { apply, createBoard, historyState, redo, resetStore, undo } from "@/store/boardStore";
import type { StickyItem } from "@/model/types";

const s = (id: string, tabId: string): StickyItem => ({ id, tabId, kind: "sticky", text: "", x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 });

describe("undo/redo button state", () => {
  beforeEach(() => resetStore());
  it("tracks whether undo and redo are possible", () => {
    const t = createBoard("B").tabOrder[0];
    expect(historyState.getState()).toEqual({ canUndo: false, canRedo: false });
    apply([{ t: "put", item: s("a", t) }]);
    expect(historyState.getState()).toEqual({ canUndo: true, canRedo: false });
    undo();
    expect(historyState.getState()).toEqual({ canUndo: false, canRedo: true });
    redo();
    expect(historyState.getState()).toEqual({ canUndo: true, canRedo: false });
    resetStore();
    expect(historyState.getState()).toEqual({ canUndo: false, canRedo: false });
  });
});
