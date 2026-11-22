import { beforeEach, describe, expect, it } from "vitest";
import { commitStroke, resetChunker } from "@/ink/chunker";
import { stackOrder } from "@/canvas/stack";
import { apply, boardStore, createBoard, resetStore } from "@/store/boardStore";
import type { ImageItem, InkChunk, Stroke } from "@/model/types";

let tab: string;
const stroke = (id: string, y: number, highlighter: boolean): Stroke =>
  ({ id, color: "#000", size: highlighter ? 18 : 4, highlighter, points: [[0, y, .5], [200, y, .5]] });
const chunkOf = (strokeId: string) => Object.values(boardStore.getState().items)
  .find((i): i is InkChunk => i.kind === "ink" && i.strokes.some((s) => s.id === strokeId))!;
const photo = (z: number): ImageItem => ({ id: "photo", tabId: tab, kind: "image", blobKey: "k", naturalW: 1, naturalH: 1, x: -50, y: -50, w: 400, h: 300, z, rot: 0, updatedAt: 0 });

beforeEach(() => { resetStore(); resetChunker(); tab = createBoard("B").tabOrder[0]; });

describe("highlights sit under pen lines", () => {
  it("a highlight over existing writing goes underneath it", () => {
    apply(commitStroke(tab, stroke("pen", 50, false), 1000));
    apply(commitStroke(tab, stroke("hl", 52, true), 9000));
    expect(chunkOf("hl").z).toBeLessThan(chunkOf("pen").z);
  });

  it("…but stays above the photo it's on", () => {
    apply([{ t: "put", item: photo(0) }]);
    apply(commitStroke(tab, stroke("pen", 50, false), 1000));
    apply(commitStroke(tab, stroke("hl", 52, true), 9000));
    const hl = chunkOf("hl").z;
    expect(hl).toBeGreaterThan(0);
    expect(hl).toBeLessThan(chunkOf("pen").z);
  });

  it("pen lines drawn after a highlight go on top of it", () => {
    apply(commitStroke(tab, stroke("hl", 52, true), 1000));
    apply(commitStroke(tab, stroke("pen", 50, false), 9000));
    expect(chunkOf("pen").z).toBeGreaterThan(chunkOf("hl").z);
  });

  it("a highlight session that moves onto writing drops under it", () => {
    apply(commitStroke(tab, stroke("pen", 50, false), 1000));
    apply(commitStroke(tab, stroke("hl1", 900, true), 9000));
    apply(commitStroke(tab, stroke("hl2", 52, true), 9500));
    expect(chunkOf("hl2").z).toBeLessThan(chunkOf("pen").z);
  });

  it("a highlight over a typed text note goes underneath the text", () => {
    apply([{ t: "put", item: { id: "note", tabId: tab, kind: "text", doc: [{ type: "p", spans: [{ text: "crest" }] }], x: -10, y: 30, w: 250, h: 40, z: 3, rot: 0, updatedAt: 0 } }]);
    apply(commitStroke(tab, stroke("hl", 52, true), 9000));
    expect(chunkOf("hl").z).toBeLessThan(3);
  });

  it("drawing order uses whole-number layers, so in-between layers still stack correctly", () => {
    const order = stackOrder([{ id: "a", z: 4.5 }, { id: "b", z: -1 }, { id: "c", z: 5 }, { id: "d", z: 3 }]);
    expect(order).toEqual({ b: 1, d: 2, a: 3, c: 4 });
  });

  it("a highlight away from any writing just goes on top", () => {
    apply(commitStroke(tab, stroke("pen", 50, false), 1000));
    apply(commitStroke(tab, stroke("hl", 900, true), 9000));
    expect(chunkOf("hl").z).toBeGreaterThan(chunkOf("pen").z);
  });
});
