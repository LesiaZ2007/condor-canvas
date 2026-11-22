import { describe, expect, it } from "vitest";
import { shapePoints } from "@/items/shapeGeometry";
import { restyleSelection } from "@/select/restyle";
import type { ShapeItem, TextItem } from "@/model/types";

describe("shape geometry", () => {
  it.each([["triangle", 3], ["diamond", 4], ["hexagon", 6], ["star", 10]] as const)("%s has %i corners inside its box", (kind, n) => {
    const pts = shapePoints(kind, 200, 100);
    expect(pts).toHaveLength(n);
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(200);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100);
    }
  });
});

describe("restyling shapes and text backgrounds", () => {
  const shape: ShapeItem = { id: "s", tabId: "t", kind: "shape", shape: "rect", stroke: "#000", fill: null, x: 0, y: 0, w: 10, h: 10, z: 0, rot: 0, updatedAt: 0 };
  const text: TextItem = { id: "x", tabId: "t", kind: "text", doc: [], x: 0, y: 0, w: 10, h: 10, z: 0, rot: 0, updatedAt: 0 };
  it("changes a shape's outline, fill, width and dash", () => {
    const ops = restyleSelection({ itemIds: ["s"], strokeRefs: [] }, { s: shape }, { shapeStroke: "#24407a", shapeFill: "#cfe0f2", shapeWidth: 4, shapeDash: true });
    expect((ops[0] as { item: ShapeItem }).item).toMatchObject({ stroke: "#24407a", fill: "#cfe0f2", strokeWidth: 4, dash: true });
  });
  it("can clear a shape's fill", () => {
    const ops = restyleSelection({ itemIds: ["s"], strokeRefs: [] }, { s: { ...shape, fill: "#fff" } }, { shapeFill: null });
    expect((ops[0] as { item: ShapeItem }).item.fill).toBeNull();
  });
  it("gives a text box a background", () => {
    const ops = restyleSelection({ itemIds: ["x"], strokeRefs: [] }, { x: text }, { textBg: "#ffffff" });
    expect((ops[0] as { item: TextItem }).item.bg).toBe("#ffffff");
  });
});
