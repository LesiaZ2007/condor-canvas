import { describe, expect, it } from "vitest";
import { screenToWorld, worldToScreen, zoomAt, viewportWorldRect } from "@/canvas/camera";

describe("camera", () => {
  it("round-trips screen and world points", () => {
    const c = { x: 10, y: 20, zoom: 2.5 };
    const p = { x: 123, y: -45 };
    const back = worldToScreen(c, screenToWorld(c, p));
    expect(back.x).toBeCloseTo(123, 9);
    expect(back.y).toBeCloseTo(-45, 9);
  });

  it("zoomAt keeps the world point under the cursor fixed", () => {
    const c = { x: 50, y: -30, zoom: 1.3 };
    const s = { x: 400, y: 300 };
    const before = screenToWorld(c, s);
    const after = screenToWorld(zoomAt(c, s, 2), s);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it("zoomAt clamps zoom to 0.05..8", () => {
    expect(zoomAt({ x: 0, y: 0, zoom: 6 }, { x: 0, y: 0 }, 10).zoom).toBe(8);
    expect(zoomAt({ x: 0, y: 0, zoom: 0.1 }, { x: 0, y: 0 }, 0.01).zoom).toBe(0.05);
  });

  it("viewportWorldRect gives the visible world area", () => {
    expect(viewportWorldRect({ x: 0, y: 0, zoom: 2 }, 800, 600)).toEqual({ x: 0, y: 0, w: 400, h: 300 });
  });
});
