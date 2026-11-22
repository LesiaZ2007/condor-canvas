import { describe, expect, it } from "vitest";
import { boundsOf, exportScale, pdfPage, EXPORT_PAD } from "@/items/exportPlan";
import type { StickyItem } from "@/model/types";

const card = (id: string, x: number, y: number, w = 100, h = 100, tabId = "t"): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "", x, y, w, h, z: 0, rot: 0, updatedAt: 0 });

describe("export planning", () => {
  it("the whole tab is the box around everything on it, with a margin", () => {
    const r = boundsOf([card("a", 0, 0), card("b", 300, 200, 50, 50)]);
    expect(r).toEqual({ x: -EXPORT_PAD, y: -EXPORT_PAD, w: 350 + EXPORT_PAD * 2, h: 250 + EXPORT_PAD * 2 });
  });

  it("nothing to export gives no box", () => {
    expect(boundsOf([])).toBeNull();
  });

  it("picks a picture scale that stays under the size browsers can handle", () => {
    expect(exportScale({ x: 0, y: 0, w: 1000, h: 800 }, 2)).toBe(2);
    expect(exportScale({ x: 0, y: 0, w: 20000, h: 1000 }, 2) * 20000).toBeLessThanOrEqual(8000);
  });

  it("PDF pages follow the export's shape", () => {
    expect(pdfPage({ x: 0, y: 0, w: 1600, h: 900 })).toMatchObject({ orientation: "landscape" });
    expect(pdfPage({ x: 0, y: 0, w: 600, h: 900 })).toMatchObject({ orientation: "portrait" });
    const p = pdfPage({ x: 0, y: 0, w: 1000, h: 500 });
    expect(p.w / p.h).toBeCloseTo(2);
  });
});
