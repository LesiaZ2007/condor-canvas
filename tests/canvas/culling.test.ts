import { describe, expect, it } from "vitest";
import { visibleItems } from "@/canvas/culling";
import type { StickyItem } from "@/model/types";

const at = (id: string, x: number, y: number): StickyItem =>
  ({ id, tabId: "t", kind: "sticky", text: "", x, y, w: 100, h: 100, z: 0, rot: 0, updatedAt: 0 });

describe("visibleItems", () => {
  const view = { x: 0, y: 0, w: 800, h: 600 };
  it("drops items far outside the view plus margin", () => {
    expect(visibleItems([at("far", 2000, 2000)], view)).toEqual([]);
  });
  it("keeps items overlapping the edge or inside the margin", () => {
    const ids = visibleItems([at("edge", 750, 550), at("margin", -250, 0)], view).map((i) => i.id);
    expect(ids).toEqual(["edge", "margin"]);
  });
});
