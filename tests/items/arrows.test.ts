import { describe, expect, it } from "vitest";
import { resolveEndpoint, shapeRect, arrowEnds } from "@/items/arrows";
import { deleteSelection, moveSelection } from "@/select/selection";
import type { ArrowItem, StickyItem } from "@/model/types";

const card = (id: string, x: number, y: number): StickyItem =>
  ({ id, tabId: "t", kind: "sticky", text: "", x, y, w: 100, h: 100, z: 0, rot: 0, updatedAt: 0 });
const arrow: ArrowItem = { id: "ar", tabId: "t", kind: "arrow", from: { itemId: "A" }, to: { itemId: "B" }, stroke: "#24407a", x: 0, y: 0, w: 0, h: 0, z: 1, rot: 0, updatedAt: 0 };

describe("arrows", () => {
  it("an attached end follows its card when the card moves", () => {
    const items = { A: card("A", 0, 0), B: card("B", 300, 0), ar: arrow };
    const before = arrowEnds(arrow, items)[1];
    const moved = { ...items, B: { ...items.B, x: 400 } };
    const after = arrowEnds(arrow, moved)[1];
    expect(after.x - before.x).toBeCloseTo(100);
  });

  it("an attached end sits on the card's edge facing the other end", () => {
    const items = { A: card("A", 0, 0), B: card("B", 300, 0), ar: arrow };
    const [, end] = arrowEnds(arrow, items);
    expect(end.x).toBeCloseTo(300);
    expect(end.y).toBeCloseTo(50);
  });

  it("resolveEndpoint for a free point is the point", () => {
    expect(resolveEndpoint({ point: { x: 5, y: 6 } }, {}, { x: 0, y: 0 })).toEqual({ x: 5, y: 6 });
  });

  it("deleting a card turns arrow ends attached to it into fixed points, in the same step", () => {
    const items = { A: card("A", 0, 0), B: card("B", 300, 0), ar: arrow };
    const ops = deleteSelection({ itemIds: ["B"], strokeRefs: [] }, items);
    const put = ops.find((o) => o.t === "put" && o.item.id === "ar") as { item: ArrowItem } | undefined;
    expect(put?.item.to).toEqual({ point: { x: 300, y: 50 } });
    expect(ops).toContainEqual({ t: "del", id: "B" });
  });

  it("moving a free arrow shifts its point ends", () => {
    const free: ArrowItem = { ...arrow, from: { point: { x: 0, y: 0 } }, to: { point: { x: 10, y: 0 } } };
    const ops = moveSelection({ itemIds: ["ar"], strokeRefs: [] }, 5, 5, { ar: free });
    expect((ops[0] as { item: ArrowItem }).item.to).toEqual({ point: { x: 15, y: 5 } });
  });

  it("shift-drag makes a square shape", () => {
    const r = shapeRect({ x: 0, y: 0 }, { x: 80, y: 30 }, true);
    expect(r.w).toBe(r.h);
    expect(shapeRect({ x: 50, y: 50 }, { x: 10, y: 20 }, false)).toEqual({ x: 10, y: 20, w: 40, h: 30 });
  });
});
