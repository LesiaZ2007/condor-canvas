import { describe, expect, it } from "vitest";
import { eraseAt } from "@/ink/eraser";
import type { InkChunk, Stroke } from "@/model/types";

const st = (id: string, pts: [number, number][]): Stroke =>
  ({ id, color: "#000", size: 4, highlighter: false, points: pts.map(([x, y]) => [x, y, 0.5]) });
const chunk = (strokes: Stroke[]): InkChunk =>
  ({ id: "c", tabId: "t", kind: "ink", strokes, x: -10, y: -10, w: 300, h: 300, z: 0, rot: 0, updatedAt: 0 });

describe("eraseAt", () => {
  it("removes only the stroke the eraser crosses", () => {
    const c = chunk([st("a", [[0, 0], [100, 0]]), st("b", [[0, 100], [100, 100]])]);
    const ops = eraseAt([c], { x: 50, y: 3 }, 6);
    expect(ops).toHaveLength(1);
    const op = ops[0];
    expect(op.t).toBe("put");
    if (op.t === "put" && op.item.kind === "ink") expect(op.item.strokes.map((s) => s.id)).toEqual(["b"]);
  });

  it("deletes the chunk when its last stroke is erased", () => {
    const c = chunk([st("a", [[0, 0], [100, 0]])]);
    expect(eraseAt([c], { x: 50, y: 0 }, 6)).toEqual([{ t: "del", id: "c" }]);
  });

  it("does nothing when nothing is hit", () => {
    expect(eraseAt([chunk([st("a", [[0, 0], [100, 0]])])], { x: 50, y: 60 }, 6)).toEqual([]);
  });
});
