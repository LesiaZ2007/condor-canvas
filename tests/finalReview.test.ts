import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDb, writeOps, loadTabItems } from "@/persist/db";
import { addTab, apply, boardStore, createBoard, deleteTab, historyMark, resetStore, setActiveTab, undo } from "@/store/boardStore";
import { isTyping } from "@/input/typing";
import { addImages, type ImageDeps } from "@/items/images";
import { createPointerRouter, type PointerLike } from "@/input/pointerRouter";
import type { StickyItem, Tab } from "@/model/types";

const sticky = (id: string, tabId: string): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "x", x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 });

describe("final review fixes", () => {
  beforeEach(() => resetStore());

  it("a tab deleted and restored within one save batch keeps its items on disk", async () => {
    const db = (await openDb(`fr-${Math.random()}`))!;
    const tab: Tab = { id: "tX", boardId: "b", name: "T", camera: { x: 0, y: 0, zoom: 1 } };
    await writeOps(db, [{ t: "putTab", tab }, { t: "put", item: sticky("s1", "tX") }]);
    await writeOps(db, [{ t: "del", id: "s1" }, { t: "delTab", id: "tX" }, { t: "putTab", tab }, { t: "put", item: sticky("s1", "tX") }]);
    expect(await loadTabItems(db, "tX")).toHaveLength(1);
  });

  it("historyMark moves whenever an undoable change is made", () => {
    const t = createBoard("B").tabOrder[0];
    const m = historyMark();
    apply([{ t: "put", item: sticky("a", t) }], { undoable: false });
    expect(historyMark()).toBe(m);
    apply([{ t: "put", item: sticky("b", t) }]);
    expect(historyMark()).not.toBe(m);
  });

  it("undo switches to the tab it changes so nothing changes out of sight", () => {
    const b = createBoard("B");
    const t1 = b.tabOrder[0];
    const t2 = addTab(b.id, "Two").id;
    setActiveTab(t1);
    apply([{ t: "put", item: sticky("s", t1) }]);
    setActiveTab(t2);
    undo();
    expect(boardStore.getState().activeTabId).toBe(t1);
    expect(deleteTab).toBeTypeOf("function");
  });

  it("any contentEditable counts as typing, including plaintext-only", () => {
    const d = document.createElement("div");
    d.setAttribute("contenteditable", "plaintext-only");
    document.body.appendChild(d);
    expect(isTyping(d)).toBe(true);
    expect(isTyping(document.createElement("input"))).toBe(true);
    expect(isTyping(document.createElement("button"))).toBe(false);
  });

  it("an image is still placed when storage is full, and unreadable images are counted", async () => {
    const t = createBoard("B").tabOrder[0];
    const deps: ImageDeps = {
      decode: async (b) => { if ((b as Blob).type === "image/heic") throw new Error("nope"); return { width: 100, height: 100 }; },
      encode: async () => new Blob(["x"], { type: "image/webp" }),
      putBlob: async () => { throw new DOMException("full", "QuotaExceededError"); },
    };
    const r = await addImages(t, [new Blob(["a"], { type: "image/png" }), new Blob(["b"], { type: "image/heic" })], { x: 0, y: 0 }, deps);
    expect(r.ids).toHaveLength(1);
    expect(r.failed).toBe(1);
    expect(Object.values(boardStore.getState().items).filter((i) => i.kind === "image")).toHaveLength(1);
  });

  it("the router reports busy while the pen is down and just after", () => {
    vi.useFakeTimers();
    const r = createPointerRouter({ onToolDown() {}, onToolMove() {}, onToolUp() {}, onPan() {}, onPinch() {}, onTwoFingerTap() {} });
    const e = (o: Partial<PointerLike>): PointerLike => ({ pointerId: 1, pointerType: "pen", x: 0, y: 0, pressure: .5, buttons: 1, timeStamp: 0, ...o });
    expect(r.busy()).toBe(false);
    r.down(e({}));
    expect(r.busy()).toBe(true);
    r.up(e({}));
    expect(r.busy()).toBe(true);
    vi.advanceTimersByTime(400);
    expect(r.busy()).toBe(false);
    vi.useRealTimers();
  });
});
