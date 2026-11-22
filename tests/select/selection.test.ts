import { describe, expect, it } from "vitest";
import { lassoHit, moveSelection, resizeItem } from "@/select/selection";
import type { InkChunk, StickyItem, Stroke } from "@/model/types";

const card: StickyItem = { id: "card", tabId: "t", kind: "sticky", text: "", x: 10, y: 10, w: 50, h: 50, z: 1, rot: 0, updatedAt: 0 };
const half: Stroke = { id: "s1", color: "#000", size: 2, highlighter: false, points: [[20, 100, .5], [40, 100, .5], [300, 100, .5], [320, 100, .5], [340, 100, .5]] };
const whole: Stroke = { id: "s2", color: "#000", size: 2, highlighter: false, points: [[20, 120, .5], [60, 120, .5]] };
const ink: InkChunk = { id: "ink", tabId: "t", kind: "ink", strokes: [half, whole], x: 0, y: 90, w: 350, h: 40, z: 0, rot: 0, updatedAt: 0 };
const lasso = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 140 }, { x: 0, y: 140 }];

describe("selection", () => {
  it("lasso selects a fully enclosed card and strokes mostly inside, not ones half outside", () => {
    const hit = lassoHit([card, ink], lasso);
    expect(hit.itemIds).toEqual(["card"]);
    expect(hit.strokeRefs).toEqual([{ chunkId: "ink", strokeId: "s2" }]);
  });

  it("moving selected strokes lifts them into a new chunk with the same shape", () => {
    const ops = moveSelection({ itemIds: [], strokeRefs: [{ chunkId: "ink", strokeId: "s2" }] }, 10, 5, { ink });
    const puts = ops.filter((o) => o.t === "put").map((o) => (o as { item: InkChunk }).item);
    const old = puts.find((p) => p.id === "ink")!;
    const fresh = puts.find((p) => p.id !== "ink")!;
    expect(old.strokes.map((s) => s.id)).toEqual(["s1"]);
    expect(fresh.strokes[0].points).toEqual([[30, 125, .5], [70, 125, .5]]);
  });

  it("moves cards by dx, dy", () => {
    const ops = moveSelection({ itemIds: ["card"], strokeRefs: [] }, 7, -3, { card });
    expect(ops).toEqual([{ t: "put", item: { ...card, x: 17, y: 7 } }]);
  });

  it("resizes from the se corner and keeps aspect when asked", () => {
    expect(resizeItem(card, "se", { x: 110, y: 40 }, false)).toMatchObject({ x: 10, y: 10, w: 100, h: 30 });
    expect(resizeItem(card, "se", { x: 110, y: 40 }, true)).toMatchObject({ w: 100, h: 100 });
  });

  it("never resizes below 24px", () => {
    expect(resizeItem(card, "se", { x: 0, y: 0 }, false)).toMatchObject({ w: 24, h: 24 });
  });
});
