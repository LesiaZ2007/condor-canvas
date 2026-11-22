import { describe, expect, it } from "vitest";
import { reorderLayers } from "@/select/layers";
import type { Item, StickyItem } from "@/model/types";

const s = (id: string, z: number): StickyItem => ({ id, tabId: "t", kind: "sticky", text: "", x: 0, y: 0, w: 1, h: 1, z, rot: 0, updatedAt: 0 });
const order = (items: Record<string, Item>, ops: { t: string; item?: Item }[]) => {
  const next = { ...items };
  for (const o of ops) if (o.item) next[o.item.id] = o.item;
  return Object.values(next).sort((a, b) => a.z - b.z).map((i) => i.id);
};
const items = { a: s("a", 0), b: s("b", 1), c: s("c", 2), d: s("d", 3) };

describe("reorderLayers", () => {
  it("bring to front puts the selection on top", () => {
    expect(order(items, reorderLayers(["b"], items, "front"))).toEqual(["a", "c", "d", "b"]);
  });
  it("send to back puts the selection at the bottom", () => {
    expect(order(items, reorderLayers(["c"], items, "back"))).toEqual(["c", "a", "b", "d"]);
  });
  it("forward moves one step up", () => {
    expect(order(items, reorderLayers(["b"], items, "forward"))).toEqual(["a", "c", "b", "d"]);
  });
  it("backward moves one step down", () => {
    expect(order(items, reorderLayers(["c"], items, "backward"))).toEqual(["a", "c", "b", "d"]);
  });
  it("keeps the relative order of several selected items", () => {
    expect(order(items, reorderLayers(["a", "c"], items, "front"))).toEqual(["b", "d", "a", "c"]);
  });
  it("does nothing when already on top", () => {
    expect(reorderLayers(["d"], items, "front")).toEqual([]);
  });
});
