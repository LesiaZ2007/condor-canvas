import { describe, expect, it } from "vitest";
import { contentKey, restoreOps, toKeep, type BoardContent } from "@/history/snapshots";
import type { Board, StickyItem, Tab } from "@/model/types";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const board = (tabOrder: string[], extra: Partial<Board> = {}): Board =>
  ({ id: "b", name: "Hoopoe", themeId: "studio", tabOrder, updatedAt: 1, ...extra } as Board);
const tab = (id: string, name = id): Tab => ({ id, boardId: "b", name, camera: { x: 0, y: 0, zoom: 1 } });
const note = (id: string, tabId: string, text: string): StickyItem =>
  ({ id, tabId, kind: "sticky", text, x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 5 });

describe("which snapshots are kept", () => {
  const now = 100 * DAY;
  it("keeps everything from the last day, then the last one of each day for 30 days", () => {
    const snaps = [
      { id: "now", at: now - 5 * MIN }, { id: "morning", at: now - 3 * HOUR },
      { id: "y-early", at: now - DAY - 6 * HOUR }, { id: "y-late", at: now - DAY - 1 * HOUR },
      { id: "week", at: now - 7 * DAY }, { id: "old", at: now - 40 * DAY },
    ];
    expect(toKeep(snaps, now).sort()).toEqual(["morning", "now", "week", "y-late"].sort());
  });
});

describe("restoring a snapshot", () => {
  it("brings back deleted things, removes added ones, and puts back changed words and tabs", () => {
    const then: BoardContent = { board: board(["t1", "t2"]), tabs: [tab("t1", "Main"), tab("t2", "Sketches")], items: [note("a", "t1", "brass rod"), note("b", "t2", "cam")] };
    const now: BoardContent = {
      board: board(["t1", "t3"], { name: "Renamed", inbox: [{ id: "i1" }] as never }),
      tabs: [{ ...tab("t1", "Main (renamed)"), camera: { x: 9, y: 9, zoom: 2 } }, tab("t3", "New tab")],
      items: [note("a", "t1", "brass rod 3mm"), note("c", "t1", "added later"), note("d", "t3", "on the new tab")],
    };
    const ops = restoreOps(now, then);
    const puts = ops.filter((o) => o.t === "put").map((o) => (o.t === "put" ? `${o.item.id}:${(o.item as StickyItem).text}` : ""));
    expect(puts.sort()).toEqual(["a:brass rod", "b:cam"]);
    expect(ops.filter((o) => o.t === "del").map((o) => (o.t === "del" ? o.id : "")).sort()).toEqual(["c", "d"]);
    expect(ops).toContainEqual({ t: "delTab", id: "t3" });
    const tabPuts = ops.filter((o) => o.t === "putTab");
    expect(tabPuts.map((o) => (o.t === "putTab" ? o.tab.id : "")).sort()).toEqual(["t1", "t2"]);
    // the tab you're looking at stays where you are
    expect(tabPuts.find((o) => o.t === "putTab" && o.tab.id === "t1")).toMatchObject({ tab: { camera: { x: 9, y: 9, zoom: 2 } } });
    const b = ops.find((o) => o.t === "putBoard");
    expect(b).toMatchObject({ board: { name: "Hoopoe", tabOrder: ["t1", "t2"] } });
    // things waiting in the inbox now aren't lost
    expect(b && b.t === "putBoard" && b.board.inbox).toEqual([{ id: "i1" }]);
    // tabs are made before their items, and items are removed before their tab
    const idx = (pred: (o: (typeof ops)[number]) => boolean) => ops.findIndex(pred);
    expect(idx((o) => o.t === "putTab" && o.tab.id === "t2")).toBeLessThan(idx((o) => o.t === "put" && o.item.id === "b"));
    expect(idx((o) => o.t === "del" && o.id === "d")).toBeLessThan(idx((o) => o.t === "delTab" && o.id === "t3"));
  });

  it("restoring a snapshot identical to now changes nothing", () => {
    const c: BoardContent = { board: board(["t1"]), tabs: [tab("t1")], items: [note("a", "t1", "x")] };
    expect(restoreOps(c, structuredClone(c))).toEqual([]);
  });
});

describe("telling whether anything changed", () => {
  it("ignores save times, camera and item order", () => {
    const a: BoardContent = { board: board(["t1"]), tabs: [tab("t1")], items: [note("a", "t1", "x"), note("b", "t1", "y")] };
    const b: BoardContent = { board: { ...a.board, updatedAt: 99 }, tabs: [{ ...tab("t1"), camera: { x: 5, y: 5, zoom: 3 } }], items: [{ ...note("b", "t1", "y"), updatedAt: 77 }, note("a", "t1", "x")] };
    expect(contentKey(a)).toBe(contentKey(b));
    expect(contentKey(a)).not.toBe(contentKey({ ...a, items: [note("a", "t1", "changed"), note("b", "t1", "y")] }));
  });
});
