import { describe, expect, it } from "vitest";
import { areaHit, containedIn, fitCamera, areasOf, AREA_TAG_H } from "@/items/areas";
import type { FrameItem, StickyItem } from "@/model/types";
import { moveSelection } from "@/select/selection";

const area: FrameItem = { id: "a", tabId: "t", kind: "frame", name: "Crest mechanism", x: 0, y: 0, w: 400, h: 300, z: 0, rot: 0, updatedAt: 0 };
const card = (id: string, x: number, y: number, tabId = "t"): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "", x, y, w: 100, h: 100, z: 1, rot: 0, updatedAt: 0 });

describe("named areas", () => {
  it("only the outline and the name tag pick the area; its inside stays for its contents", () => {
    expect(areaHit(area, { x: 200, y: 150 }, 6)).toBe(false);
    expect(areaHit(area, { x: 2, y: 150 }, 6)).toBe(true);
    expect(areaHit(area, { x: 398, y: 299 }, 6)).toBe(true);
    expect(areaHit(area, { x: 20, y: -AREA_TAG_H / 2 }, 6)).toBe(true);
  });

  it("knows which things are fully inside it", () => {
    const items = { a: area, in: card("in", 50, 50), out: card("out", 350, 250), other: card("other", 10, 10, "t2") };
    expect(containedIn(area, items)).toEqual(["in"]);
  });

  it("fits the camera to an area with a margin, centred", () => {
    const c = fitCamera({ x: 0, y: 0, w: 400, h: 300 }, 1000, 600);
    expect(c.zoom).toBeCloseTo(Math.min((1000 - 120) / 400, (600 - 120) / 300));
    const centreX = c.x + 1000 / c.zoom / 2, centreY = c.y + 600 / c.zoom / 2;
    expect(centreX).toBeCloseTo(200); expect(centreY).toBeCloseTo(150);
  });

  it("moving a whole ink chunk moves its strokes too (areas carry drawings)", () => {
    const ink = { id: "k", tabId: "t", kind: "ink" as const, x: 0, y: 0, w: 10, h: 10, z: 0, rot: 0, updatedAt: 0,
      strokes: [{ id: "s", color: "#000", size: 2, highlighter: false, points: [[1, 2, .5]] as [number, number, number][] }] };
    const ops = moveSelection({ itemIds: ["k"], strokeRefs: [] }, 10, 20, { k: ink });
    expect((ops[0] as { item: typeof ink }).item.strokes[0].points[0]).toEqual([11, 22, .5]);
  });

  it("lists a tab's areas by name", () => {
    const b: FrameItem = { ...area, id: "b", name: "Aesthetic refs" };
    expect(areasOf("t", { a: area, b, c: card("c", 0, 0) }).map((f) => f.name)).toEqual(["Aesthetic refs", "Crest mechanism"]);
  });
});
