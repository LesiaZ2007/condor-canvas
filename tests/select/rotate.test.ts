import { describe, expect, it } from "vitest";
import { angleFromPointer, rotatable, rotateHandlePos } from "@/select/rotate";
import type { InkChunk, StickyItem } from "@/model/types";

const card: StickyItem = { id: "c", tabId: "t", kind: "sticky", text: "", x: 0, y: 0, w: 100, h: 100, z: 0, rot: 0, updatedAt: 0 };

describe("rotation", () => {
  it("dragging the handle to the right of centre is 90°", () => {
    expect(angleFromPointer(card, { x: 200, y: 50 }, false)).toBeCloseTo(90);
  });
  it("dragging straight up is 0°, left is -90°", () => {
    expect(angleFromPointer(card, { x: 50, y: -100 }, false)).toBeCloseTo(0);
    expect(angleFromPointer(card, { x: -100, y: 50 }, false)).toBeCloseTo(-90);
  });
  it("Shift snaps to 15° steps", () => {
    expect(angleFromPointer(card, { x: 50 + Math.sin(0.4) * 100, y: 50 - Math.cos(0.4) * 100 }, true)).toBe(30);
  });
  it("the handle sits above the card and turns with it", () => {
    expect(rotateHandlePos(card, 28)).toEqual({ x: 50, y: -28 });
    const p = rotateHandlePos({ ...card, rot: 90 }, 28);
    expect(p.x).toBeCloseTo(128); expect(p.y).toBeCloseTo(50);
  });
  it("ink and arrows can't be rotated; cards can", () => {
    expect(rotatable(card)).toBe(true);
    expect(rotatable({ ...card, kind: "ink", strokes: [] } as unknown as InkChunk)).toBe(false);
  });
});
