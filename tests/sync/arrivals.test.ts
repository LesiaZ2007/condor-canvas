import { beforeEach, describe, expect, it } from "vitest";
import { arrivalStore, arrived, boardArrivedAt, markArrivals } from "@/sync/arrivals";
import type { Op } from "@/store/boardStore";
import type { StickyItem } from "@/model/types";

const sticky = (id: string, tabId: string): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "x", x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 1 });
const tabs = { t1: { id: "t1", boardId: "b1", name: "Main", camera: { x: 0, y: 0, zoom: 1 } } };

describe("things that arrive from your other device", () => {
  beforeEach(() => arrivalStore.setState({ items: {}, boards: {} }));

  it("new and changed items are marked for a few seconds, and their board too", () => {
    const ops: Op[] = [{ t: "put", item: sticky("s1", "t1") }, { t: "del", id: "s2" }];
    markArrivals(ops, tabs, 1000);
    expect(arrived("s1", 1000)).toBe(true);
    expect(arrived("s1", 1000 + 7000)).toBe(true);
    expect(arrived("s1", 1000 + 9000)).toBe(false);
    expect(arrived("s2", 1000)).toBe(false); // deletions have nothing to show
    expect(boardArrivedAt("b1")).toBe(1000);
  });

  it("a renamed tab or board counts as a change to that board", () => {
    markArrivals([{ t: "putTab", tab: tabs.t1 }], tabs, 50);
    expect(boardArrivedAt("b1")).toBe(50);
    markArrivals([{ t: "putBoard", board: { id: "b2" } as never }], tabs, 60);
    expect(boardArrivedAt("b2")).toBe(60);
  });

  it("nothing arriving marks nothing", () => {
    markArrivals([], tabs, 10);
    expect(arrivalStore.getState()).toEqual({ items: {}, boards: {} });
  });
});
