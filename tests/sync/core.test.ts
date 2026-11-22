import { describe, expect, it } from "vitest";
import { changedKeys, recordFor, remoteOps, resolveRejected, keyOf, type Lookup } from "@/sync/core";
import { MemoryServer } from "@/sync/memoryServer";
import { invalidRequest, newSyncCode, normalizeCode, formatCode, CODE_RE } from "@/sync/protocol";
import type { BoardState, Op } from "@/store/boardStore";
import type { Board, StickyItem, Tab } from "@/model/types";

const cam = { x: 10, y: 20, zoom: 2 };
const board: Board = { id: "b", name: "Hoopoe", themeId: "studio", tabOrder: ["t"], createdAt: 1, updatedAt: 100 };
const tab: Tab = { id: "t", boardId: "b", name: "Main", camera: cam };
const sticky = (text: string, at: number, id = "s"): StickyItem =>
  ({ id, tabId: "t", kind: "sticky", text, x: 0, y: 0, w: 180, h: 180, z: 1, rot: 0, updatedAt: at });
const state = (items: StickyItem[] = []): BoardState => ({ boards: { b: board }, tabs: { t: tab }, items: Object.fromEntries(items.map((i) => [i.id, i])), activeTabId: "t" });
const lookupIn = (s: BoardState): Lookup => async (kind, id) => (kind === "item" ? s.items[id] : kind === "tab" ? s.tabs[id] : s.boards[id]);

describe("what gets sent", () => {
  it("each edit becomes one change, timed by the edit", () => {
    const ops: Op[] = [{ t: "put", item: sticky("a", 500) }, { t: "del", id: "x" }, { t: "putBoard", board }];
    expect(changedKeys(ops, 900, new Map())).toEqual([
      { key: "item:s", at: 500 }, { key: "item:x", at: 900 }, { key: "board:b", at: 100 },
    ]);
  });

  it("moving around a tab (its camera) isn't sent; renaming it is", () => {
    const seen = new Map<string, string>();
    expect(changedKeys([{ t: "putTab", tab }], 1, seen)).toHaveLength(1);
    expect(changedKeys([{ t: "putTab", tab: { ...tab, camera: { x: 0, y: 0, zoom: 1 } } }], 2, seen)).toHaveLength(0);
    expect(changedKeys([{ t: "putTab", tab: { ...tab, name: "Gears" } }], 3, seen)).toHaveLength(1);
  });

  it("a record carries the thing, minus where this device is looking", async () => {
    const r = await recordFor(keyOf("tab", "t"), 5, lookupIn(state()));
    expect(r).toEqual({ kind: "tab", id: "t", at: 5, data: { id: "t", boardId: "b", name: "Main" } });
  });

  it("something no longer here is sent as deleted", async () => {
    expect(await recordFor("item:gone", 7, lookupIn(state()))).toEqual({ kind: "item", id: "gone", at: 7, deleted: true });
  });
});

describe("what arrives", () => {
  it("new things are added, tabs keep this device's view, deletions come last", () => {
    const s = state([sticky("old", 1, "old")]);
    const ops = remoteOps([
      { kind: "item", id: "old", at: 9, deleted: true, seq: 4 },
      { kind: "item", id: "n", at: 5, data: sticky("new", 5, "n"), seq: 3 },
      { kind: "tab", id: "t", at: 6, data: { id: "t", boardId: "b", name: "Renamed" }, seq: 2 },
    ], s, new Set());
    expect(ops.map((o) => o.t)).toEqual(["putTab", "put", "del"]);
    expect(ops[0]).toMatchObject({ tab: { name: "Renamed", camera: cam } });
  });

  it("a brand-new tab gets a fresh view", () => {
    const ops = remoteOps([{ kind: "tab", id: "t2", at: 1, data: { id: "t2", boardId: "b", name: "New" }, seq: 1 }], state(), new Set());
    expect(ops[0]).toMatchObject({ tab: { camera: { x: 0, y: 0, zoom: 1 } } });
  });

  it("skips things changed here and not yet sent, and its own echoes", () => {
    const s = state([sticky("mine", 50)]);
    expect(remoteOps([{ kind: "item", id: "s", at: 60, data: sticky("theirs", 60), seq: 1 }], s, new Set(["item:s"]))).toEqual([]);
    expect(remoteOps([{ kind: "item", id: "s", at: 50, data: sticky("mine", 50), seq: 1 }], s, new Set())).toEqual([]);
  });

  it("ignores deletions of things that aren't here", () => {
    expect(remoteOps([{ kind: "item", id: "nope", at: 1, deleted: true, seq: 1 }], state(), new Set())).toEqual([]);
  });
});

describe("conflicts", () => {
  it("when the other device's note wins, this device's words are kept as a copy beside it", () => {
    const local = sticky("brass rod 4mm", 50);
    const ops = resolveRejected([{ kind: "item", id: "s", at: 60, data: sticky("brass rod 3mm", 60), seq: 9 }], state([local]), () => "copy", 70);
    expect(ops).toHaveLength(2);
    expect(ops[0]).toMatchObject({ t: "put", item: { id: "copy", text: "brass rod 4mm", x: 24, y: 24 } });
    expect(ops[1]).toMatchObject({ t: "put", item: { id: "s", text: "brass rod 3mm" } });
  });

  it("no copy when the words are the same or it isn't writing", () => {
    expect(resolveRejected([{ kind: "item", id: "s", at: 60, data: sticky("same", 60), seq: 1 }], state([sticky("same", 50)]), () => "c", 1)).toHaveLength(1);
  });
});

describe("two devices through the server", () => {
  it("an edit on one shows up on the other; the newer of two edits wins on both", () => {
    const server = new MemoryServer();
    const a = server.exchange("space", { since: 0, changes: [{ kind: "item", id: "s", at: 10, data: sticky("from A", 10) }] });
    const b = server.exchange("space", { since: 0, changes: [] });
    expect(b.changes.map((c) => c.id)).toEqual(["s"]);
    const older = server.exchange("space", { since: b.cursor, changes: [{ kind: "item", id: "s", at: 5, data: sticky("old B", 5) }] });
    expect(older.rejected[0]).toMatchObject({ id: "s", at: 10 });
    const newer = server.exchange("space", { since: b.cursor, changes: [{ kind: "item", id: "s", at: 20, data: sticky("new B", 20) }] });
    expect(newer.rejected).toEqual([]);
    const backToA = server.exchange("space", { since: a.cursor, changes: [] });
    expect(backToA.changes[0]).toMatchObject({ id: "s", data: { text: "new B" } });
    expect(server.exchange("other", { since: 0, changes: [] }).changes).toEqual([]);
  });
});

describe("requests and codes", () => {
  it("rejects malformed requests", () => {
    expect(invalidRequest({ since: 0, changes: [] })).toBeNull();
    expect(invalidRequest({ since: -1, changes: [] })).not.toBeNull();
    expect(invalidRequest({ since: 0, changes: [{ kind: "nope", id: "x", at: 1, data: {} }] })).not.toBeNull();
    expect(invalidRequest({ since: 0, changes: [{ kind: "item", id: "x", at: 1 }] })).not.toBeNull();
  });

  it("sync codes are 25 easy characters, shown in groups, typed in any case", () => {
    const code = newSyncCode();
    expect(code).toMatch(CODE_RE);
    expect(normalizeCode(formatCode(code).toUpperCase())).toBe(code);
  });
});
