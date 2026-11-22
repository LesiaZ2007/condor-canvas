import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAutosave, replayJournal } from "@/persist/autosave";
import { openDb, loadTabItems } from "@/persist/db";
import { apply, createBoard, resetStore } from "@/store/boardStore";
import { wheelAction } from "@/canvas/wheel";
import { eraseAlong } from "@/ink/eraser";
import { createPointerRouter, type PointerLike } from "@/input/pointerRouter";
import type { InkChunk, StickyItem } from "@/model/types";

const sticky = (id: string, tabId: string, x = 0): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "", x, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 });

describe("journal is only for unsaved work", () => {
  beforeEach(() => { resetStore(); localStorage.clear(); vi.useFakeTimers(); });
  afterEach(() => vi.useRealTimers());

  it("a successful save clears the journal, so a reload can't replay stale data", async () => {
    const a = startAutosave({} as never, { write: async () => {} });
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t, 1) }]);
    document.dispatchEvent(Object.assign(new Event("visibilitychange")));
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(0);
    expect(localStorage.getItem("pb-journal")).toBeNull();
    await a.stop();
  });

  it("the journal holds only what is unsaved now, not every hide ever", async () => {
    let block = true;
    const a = startAutosave({} as never, { write: () => (block ? new Promise(() => {}) : Promise.resolve()) });
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pagehide"));
    const ops = JSON.parse(localStorage.getItem("pb-journal")!);
    expect(ops.filter((o: { item?: { id: string } }) => o.item?.id === "s1")).toHaveLength(1);
    block = false;
    void a.stop();
  });

  it("a journal that can't be replayed doesn't stop the app from starting", async () => {
    vi.useRealTimers();
    localStorage.setItem("pb-journal", JSON.stringify([{ t: "put", item: { notAnId: true } }]));
    const db = (await openDb(`r-${Math.random()}`))!;
    await expect(replayJournal(db)).resolves.toBeUndefined();
    expect(await loadTabItems(db, "x")).toEqual([]);
  });
});

describe("wheel", () => {
  it("trackpad two-finger scroll pans in both directions", () => {
    expect(wheelAction({ deltaX: 12, deltaY: -7, deltaMode: 0, ctrlKey: false, shiftKey: false })).toEqual({ pan: { dx: 12, dy: -7 } });
  });
  it("trackpad pinch (ctrl+wheel) zooms", () => {
    expect(wheelAction({ deltaX: 0, deltaY: 4, deltaMode: 0, ctrlKey: true, shiftKey: false })).toHaveProperty("zoom");
  });
  it("a mouse wheel notch zooms", () => {
    expect(wheelAction({ deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false, shiftKey: false })).toHaveProperty("zoom");
    expect(wheelAction({ deltaX: 0, deltaY: 3, deltaMode: 1, ctrlKey: false, shiftKey: false })).toHaveProperty("zoom");
  });
  it("shift+wheel pans sideways", () => {
    expect(wheelAction({ deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false, shiftKey: true })).toEqual({ pan: { dx: 100, dy: 0 } });
  });
});

describe("eraser along a fast swipe", () => {
  it("erases strokes crossed between two far-apart samples", () => {
    const c: InkChunk = { id: "c", tabId: "t", kind: "ink", x: 0, y: -10, w: 10, h: 120, z: 0, rot: 0, updatedAt: 0,
      strokes: [{ id: "v", color: "#000", size: 2, highlighter: false, points: [[5, -10, .5], [5, 110, .5]] }] };
    expect(eraseAlong([c], { x: -200, y: 50 }, { x: 200, y: 50 }, 6)).toEqual([{ t: "del", id: "c" }]);
  });
});

describe("two-finger tap after a pan", () => {
  it("a quick pan then a second finger does not undo", () => {
    const undo = vi.fn();
    const r = createPointerRouter({ onToolDown() {}, onToolMove() {}, onToolUp() {}, onPan() {}, onPinch() {}, onTwoFingerTap: undo });
    const e = (o: Partial<PointerLike>): PointerLike => ({ pointerId: 1, pointerType: "touch", x: 0, y: 0, pressure: 0, buttons: 1, timeStamp: 0, ...o });
    r.down(e({ pointerId: 1 }));
    r.move(e({ pointerId: 1, x: 60, timeStamp: 40 }));
    r.down(e({ pointerId: 2, x: 200, timeStamp: 60 }));
    r.up(e({ pointerId: 2, x: 200, timeStamp: 90 }));
    r.up(e({ pointerId: 1, x: 60, timeStamp: 100 }));
    expect(undo).not.toHaveBeenCalled();
  });
});
