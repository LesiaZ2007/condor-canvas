import { describe, expect, it } from "vitest";
import { packBoard, unpackBoard, blobKeysOf, BackupError } from "@/persist/backup";
import type { Board, Item, Tab } from "@/model/types";

const cam = { x: 0, y: 0, zoom: 1 };
const board: Board = { id: "b1", name: "Hoopoe", themeId: "dusk", tabOrder: ["t1", "t2"], createdAt: 1, updatedAt: 2,
  inbox: [{ id: "e1", kind: "image", blobKey: "img-inbox", at: 3 }] };
const tabs: Tab[] = [{ id: "t1", boardId: "b1", name: "Main", camera: cam }, { id: "t2", boardId: "b1", name: "Links", camera: cam }];
const base = { x: 0, y: 0, w: 10, h: 10, z: 1, rot: 0, updatedAt: 0 };
const items: Item[] = [
  { ...base, id: "i1", tabId: "t1", kind: "image", blobKey: "img-a", naturalW: 4, naturalH: 3 },
  { ...base, id: "s1", tabId: "t1", kind: "sticky", text: "cam" },
  { ...base, id: "a1", tabId: "t1", kind: "arrow", from: { itemId: "i1" }, to: { point: { x: 5, y: 5 } }, stroke: "auto" },
  { ...base, id: "l1", tabId: "t2", kind: "link", url: "https://e.org", snapshotKey: "snap-l" },
];
const blobs = { "img-a": { type: "image/png", data: "AAAA" }, "snap-l": { type: "image/jpeg", data: "BBBB" }, "img-inbox": { type: "image/png", data: "CCCC" } };

describe("board backup", () => {
  it("lists every picture the board needs", () => {
    expect(blobKeysOf(board, items).sort()).toEqual(["img-a", "img-inbox", "snap-l"]);
  });

  it("round-trips a board as a new copy with fresh ids", () => {
    const file = JSON.parse(JSON.stringify(packBoard(board, tabs, items, blobs)));
    let n = 0;
    const r = unpackBoard(file, () => `new${++n}`);
    expect(r.board.id).not.toBe("b1");
    expect(r.board.name).toBe("Hoopoe");
    expect(r.board.themeId).toBe("dusk");
    expect(r.tabs.map((t) => t.name)).toEqual(["Main", "Links"]);
    expect(r.board.tabOrder).toEqual(r.tabs.map((t) => t.id));
    expect(r.tabs.every((t) => t.boardId === r.board.id)).toBe(true);
    expect(r.items).toHaveLength(4);
    expect(r.items.some((i) => ["i1", "s1", "a1", "l1"].includes(i.id))).toBe(false);
    const tabIds = new Set(r.tabs.map((t) => t.id));
    expect(r.items.every((i) => tabIds.has(i.tabId))).toBe(true);
    expect(r.blobs).toEqual(blobs);
  });

  it("arrows still point at the same things", () => {
    const r = unpackBoard(packBoard(board, tabs, items, blobs), () => Math.random().toString(36));
    const img = r.items.find((i) => i.kind === "image")!;
    const arrow = r.items.find((i) => i.kind === "arrow")!;
    expect(arrow.kind === "arrow" && arrow.from).toEqual({ itemId: img.id });
  });

  it("refuses files that aren't Condor Canvas backups", () => {
    expect(() => unpackBoard({ hello: 1 }, () => "x")).toThrow(BackupError);
    expect(() => unpackBoard({ format: "condor-canvas", version: 99, board, tabs, items, blobs }, () => "x")).toThrow(/newer/);
  });

  it("backups made as Puffin Board, before the rename, still open", () => {
    const old = { ...JSON.parse(JSON.stringify(packBoard(board, tabs, items, blobs))), format: "puffin-board" };
    expect(packBoard(board, tabs, items, blobs).format).toBe("condor-canvas");
    expect(unpackBoard(old, () => Math.random().toString(36)).board.name).toBe("Hoopoe");
  });

  it("drops items whose tab isn't in the file", () => {
    const stray = { ...base, id: "x", tabId: "gone", kind: "sticky" as const, text: "" };
    const r = unpackBoard(packBoard(board, tabs, [...items, stray], blobs), () => Math.random().toString(36));
    expect(r.items).toHaveLength(4);
  });
});
