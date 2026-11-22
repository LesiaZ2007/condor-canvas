import { describe, expect, it } from "vitest";
import { restyleSelection } from "@/select/restyle";
import type { ImageItem, InkChunk, StickyItem, TextItem } from "@/model/types";

const sticky: StickyItem = { id: "st", tabId: "t", kind: "sticky", text: "x", x: 0, y: 0, w: 180, h: 180, z: 0, rot: 0, updatedAt: 0 };
const ink: InkChunk = { id: "ink", tabId: "t", kind: "ink", x: 0, y: 0, w: 10, h: 10, z: 0, rot: 0, updatedAt: 0, strokes: [
  { id: "a", color: "#000", size: 4, highlighter: false, points: [[0, 0, .5], [5, 5, .5]] },
  { id: "b", color: "#000", size: 4, highlighter: false, points: [[0, 0, .5], [5, 5, .5]] },
] };
const items = { st: sticky, ink };

describe("restyleSelection", () => {
  it("recolours and resizes only the selected strokes", () => {
    const ops = restyleSelection({ itemIds: [], strokeRefs: [{ chunkId: "ink", strokeId: "a" }] }, items, { inkColor: "#a8323e", inkSize: 7 });
    const c = (ops[0] as { item: InkChunk }).item;
    expect(c.strokes.find((s) => s.id === "a")).toMatchObject({ color: "#a8323e", size: 7 });
    expect(c.strokes.find((s) => s.id === "b")).toMatchObject({ color: "#000", size: 4 });
  });

  it("changes a sticky's colour and lettering", () => {
    const ops = restyleSelection({ itemIds: ["st"], strokeRefs: [] }, items, { stickyColor: "#cfe0f2", stickyFont: "type" });
    expect((ops[0] as { item: StickyItem }).item).toMatchObject({ color: "#cfe0f2", font: "type" });
  });

  it("makes a whole note bold, or not, and sets its alignment", () => {
    const t: TextItem = { id: "t1", tabId: "t", kind: "text", doc: [{ type: "p", spans: [{ text: "a" }, { text: "b", bold: true }] }], x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 };
    const on = restyleSelection({ itemIds: ["t1"], strokeRefs: [] }, { t1: t }, { textMark: { bold: true }, textAlign: "center" });
    const it1 = (on[0] as { item: TextItem }).item;
    expect(it1.doc[0].spans.every((s) => s.bold)).toBe(true);
    expect(it1.align).toBe("center");
    const off = restyleSelection({ itemIds: ["t1"], strokeRefs: [] }, { t1: it1 }, { textMark: { bold: false } });
    expect((off[0] as { item: TextItem }).item.doc[0].spans.some((s) => s.bold)).toBe(false);
  });

  it("sets an image's border style, colour and corner rounding", () => {
    const img: ImageItem = { id: "i", tabId: "t", kind: "image", blobKey: "k", naturalW: 10, naturalH: 10, x: 0, y: 0, w: 10, h: 10, z: 0, rot: 0, updatedAt: 0 };
    const ops = restyleSelection({ itemIds: ["i"], strokeRefs: [] }, { i: img }, { imageFrame: "polaroid", imageFrameColor: "#2e2a26", imageRadius: 12 });
    expect((ops[0] as { item: ImageItem }).item).toMatchObject({ frame: "polaroid", frameColor: "#2e2a26", radius: 12 });
  });

  it("turns a whole note into a heading, normal text or a list", () => {
    const t: TextItem = { id: "t1", tabId: "t", kind: "text", doc: [{ type: "p", spans: [{ text: "a" }] }, { type: "li", spans: [{ text: "b" }] }], x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 };
    const ops = restyleSelection({ itemIds: ["t1"], strokeRefs: [] }, { t1: t }, { textBlock: "h" });
    expect((ops[0] as { item: TextItem }).item.doc.map((b) => b.type)).toEqual(["h", "h"]);
  });

  it("ignores items the style doesn't apply to", () => {
    expect(restyleSelection({ itemIds: ["st"], strokeRefs: [] }, items, { inkColor: "#fff" })).toEqual([]);
  });
});
