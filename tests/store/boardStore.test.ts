import { beforeEach, describe, expect, it } from "vitest";
import {
  apply, undo, redo, canUndo, canRedo, createBoard, deleteBoard, addTab, deleteTab, itemsForTab, setActiveTab,
  subscribeOps, resetStore, boardStore, type Op,
} from "@/store/boardStore";
import type { StickyItem } from "@/model/types";

function sticky(id: string, tabId: string, text = "hi"): StickyItem {
  return { id, tabId, kind: "sticky", text, x: 0, y: 0, w: 100, h: 100, z: 0, rot: 0, updatedAt: 0 };
}

beforeEach(() => resetStore());

describe("boardStore", () => {
  it("createBoard makes a board with one tab called Main", () => {
    const b = createBoard("Hoopoe");
    const s = boardStore.getState();
    expect(s.boards[b.id].name).toBe("Hoopoe");
    expect(b.tabOrder).toHaveLength(1);
    expect(s.tabs[b.tabOrder[0]].name).toBe("Main");
    expect(s.boards[b.id].themeId).toBe("studio");
  });

  it("put then undo removes the item, redo brings it back", () => {
    const b = createBoard("B");
    const t = b.tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    expect(itemsForTab(t)).toHaveLength(1);
    undo();
    expect(itemsForTab(t)).toHaveLength(0);
    expect(canRedo()).toBe(true);
    redo();
    expect(itemsForTab(t)).toHaveLength(1);
  });

  it("applies with the same mergeKey undo as one step", () => {
    const b = createBoard("B");
    const t = b.tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    apply([{ t: "put", item: { ...sticky("s1", t), x: 10 } }], { mergeKey: "drag" });
    apply([{ t: "put", item: { ...sticky("s1", t), x: 20 } }], { mergeKey: "drag" });
    undo();
    expect((boardStore.getState().items.s1 as StickyItem).x).toBe(0);
  });

  it("deleteTab removes its items and undo restores both", () => {
    const b = createBoard("B");
    const t2 = addTab(b.id, "Aesthetic");
    apply([{ t: "put", item: sticky("s1", t2.id) }]);
    deleteTab(t2.id);
    expect(boardStore.getState().tabs[t2.id]).toBeUndefined();
    expect(boardStore.getState().items.s1).toBeUndefined();
    expect(boardStore.getState().boards[b.id].tabOrder).not.toContain(t2.id);
    undo();
    expect(boardStore.getState().tabs[t2.id]).toBeDefined();
    expect(boardStore.getState().items.s1).toBeDefined();
    expect(boardStore.getState().boards[b.id].tabOrder).toContain(t2.id);
  });

  it("deleteBoard removes the board, all tabs and items, and clears activeTabId", () => {
    const b = createBoard("Doomed");
    const t2 = addTab(b.id, "Second");
    apply([{ t: "put", item: sticky("s1", b.tabOrder[0]) }, { t: "put", item: sticky("s2", t2.id) }]);
    setActiveTab(t2.id);
    const seen: Op[] = [];
    const off = subscribeOps((ops) => seen.push(...ops));
    expect(deleteBoard(b.id)).toBe(true);
    off();
    expect(boardStore.getState().boards[b.id]).toBeUndefined();
    expect(boardStore.getState().tabs[b.tabOrder[0]]).toBeUndefined();
    expect(boardStore.getState().tabs[t2.id]).toBeUndefined();
    expect(boardStore.getState().items.s1).toBeUndefined();
    expect(boardStore.getState().items.s2).toBeUndefined();
    expect(boardStore.getState().activeTabId).toBeNull();
    expect(seen.map((o) => o.t)).toContain("delBoard");
    expect(seen.map((o) => o.t)).toContain("delTab");
    expect(deleteBoard("missing")).toBe(false);
  });

  it("refuses to delete the only tab", () => {
    const b = createBoard("B");
    expect(deleteTab(b.tabOrder[0])).toBe(false);
    expect(boardStore.getState().tabs[b.tabOrder[0]]).toBeDefined();
  });

  it("subscribeOps receives inverse ops on undo", () => {
    const b = createBoard("B");
    const t = b.tabOrder[0];
    const seen: Op[][] = [];
    const off = subscribeOps((ops) => seen.push(ops));
    apply([{ t: "put", item: sticky("s1", t) }]);
    undo();
    off();
    expect(seen[0]).toEqual([expect.objectContaining({ t: "put" })]);
    expect(seen[1]).toEqual([{ t: "del", id: "s1" }]);
  });

  it("undoing addTab moves the active tab off the removed tab", () => {
    const b = createBoard("B");
    const t2 = addTab(b.id, "X");
    boardStore.setState({ activeTabId: t2.id });
    undo();
    expect(boardStore.getState().activeTabId).toBe(b.tabOrder[0]);
  });

  it("after undo, a stale mergeKey does not absorb an unrelated edit", () => {
    const b = createBoard("B");
    const t = b.tabOrder[0];
    apply([{ t: "put", item: sticky("a", t) }], { mergeKey: "k" });
    apply([{ t: "put", item: sticky("b", t) }], { mergeKey: "z" });
    undo();
    apply([{ t: "put", item: sticky("c", t) }], { mergeKey: "k" });
    undo();
    expect(boardStore.getState().items.a).toBeDefined();
    expect(boardStore.getState().items.c).toBeUndefined();
  });

  it("put stamps updatedAt", () => {
    const b = createBoard("B");
    apply([{ t: "put", item: sticky("s1", b.tabOrder[0]) }]);
    expect(boardStore.getState().items.s1.updatedAt).toBeGreaterThan(0);
  });

  it("non-undoable applies do not create undo steps", () => {
    resetStore();
    const b = createBoard("B");
    const before = canUndo();
    apply([{ t: "put", item: sticky("s9", b.tabOrder[0]) }], { undoable: false });
    expect(canUndo()).toBe(before);
  });
});
