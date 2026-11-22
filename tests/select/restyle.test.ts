import { describe, expect, it } from "vitest";
import { restyleSelection } from "@/select/restyle";
import type { InkChunk, StickyItem } from "@/model/types";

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

  it("ignores items the style doesn't apply to", () => {
    expect(restyleSelection({ itemIds: ["st"], strokeRefs: [] }, items, { inkColor: "#fff" })).toEqual([]);
  });
});
