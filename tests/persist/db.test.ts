import { describe, expect, it } from "vitest";
import { openDb, writeOps, loadAll, loadTabItems } from "@/persist/db";
import type { Board, StickyItem, Tab } from "@/model/types";

const tab: Tab = { id: "t1", boardId: "b1", name: "Main", camera: { x: 0, y: 0, zoom: 1 } };
const board: Board = { id: "b1", name: "Hoopoe", themeId: "studio", tabOrder: ["t1"], createdAt: 1, updatedAt: 1 };
const item: StickyItem = { id: "s1", tabId: "t1", kind: "sticky", text: "crest", x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 1 };

describe("db", () => {
  it("round-trips boards, tabs and items through writeOps", async () => {
    const db = await openDb(`test-${Math.random()}`);
    expect(db).not.toBeNull();
    await writeOps(db!, [{ t: "putBoard", board }, { t: "putTab", tab }, { t: "put", item }]);
    const all = await loadAll(db!);
    expect(all.boards).toEqual([board]);
    expect(all.tabs).toEqual([tab]);
    expect(await loadTabItems(db!, "t1")).toEqual([item]);
  });

  it("del removes the item", async () => {
    const db = (await openDb(`test-${Math.random()}`))!;
    await writeOps(db, [{ t: "put", item }]);
    await writeOps(db, [{ t: "del", id: "s1" }]);
    expect(await loadTabItems(db, "t1")).toEqual([]);
  });
});
