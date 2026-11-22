import { beforeEach, describe, expect, it } from "vitest";
import { commitStroke, resetChunker } from "@/ink/chunker";
import { apply, boardStore, createBoard, resetStore } from "@/store/boardStore";
import type { InkChunk, Stroke } from "@/model/types";

let tab: string;
const stroke = (id: string, pts: [number, number, number][], highlighter = false): Stroke =>
  ({ id, points: pts, color: "#24407a", size: 4, highlighter });
const chunks = () => Object.values(boardStore.getState().items).filter((i): i is InkChunk => i.kind === "ink");
const commit = (s: Stroke, t: number) => apply(commitStroke(tab, s, t));

beforeEach(() => { resetStore(); resetChunker(); tab = createBoard("B").tabOrder[0]; });

describe("chunker", () => {
  it("strokes 1 s apart share a chunk", () => {
    commit(stroke("a", [[0, 0, .5], [10, 10, .5]]), 1000);
    commit(stroke("b", [[20, 0, .5], [30, 5, .5]]), 2000);
    expect(chunks()).toHaveLength(1);
    expect(chunks()[0].strokes.map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("a stroke 5 s after the previous starts a new chunk", () => {
    commit(stroke("a", [[0, 0, .5]]), 1000);
    commit(stroke("b", [[0, 0, .5]]), 6000);
    expect(chunks()).toHaveLength(2);
  });

  it("switching pen → highlighter → pen starts new chunks", () => {
    commit(stroke("a", [[0, 0, .5]]), 1000);
    commit(stroke("h", [[0, 0, .5]], true), 1500);
    commit(stroke("b", [[0, 0, .5]]), 2000);
    expect(chunks()).toHaveLength(3);
  });

  it("chunk bounds contain every point plus half the stroke size", () => {
    commit(stroke("a", [[10, 20, .5], [110, 70, .5]]), 1000);
    commit(stroke("b", [[-40, 0, .5]]), 1200);
    const c = chunks()[0];
    expect(c.x).toBeLessThanOrEqual(-42);
    expect(c.y).toBeLessThanOrEqual(-2);
    expect(c.x + c.w).toBeGreaterThanOrEqual(112);
    expect(c.y + c.h).toBeGreaterThanOrEqual(72);
  });

  it("a chunk that was erased away is not reused", () => {
    commit(stroke("a", [[0, 0, .5]]), 1000);
    apply([{ t: "del", id: chunks()[0].id }]);
    commit(stroke("b", [[0, 0, .5]]), 1500);
    expect(chunks()).toHaveLength(1);
    expect(chunks()[0].strokes.map((s) => s.id)).toEqual(["b"]);
  });
});
