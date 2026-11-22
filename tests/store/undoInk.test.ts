import { beforeEach, describe, expect, it } from "vitest";
import { apply, boardStore, createBoard, redo, resetStore, sealHistory, undo } from "@/store/boardStore";
import { commitStroke, resetChunker } from "@/ink/chunker";
import { eraseAt } from "@/ink/eraser";
import type { InkChunk, Stroke } from "@/model/types";

const st = (id: string, y: number): Stroke =>
  ({ id, color: "#000", size: 4, highlighter: false, points: [[0, y, .5], [100, y, .5]] });
const inkIds = () => Object.values(boardStore.getState().items).filter((i): i is InkChunk => i.kind === "ink")
  .flatMap((c) => c.strokes.map((s) => s.id)).sort();

beforeEach(() => { resetStore(); resetChunker(); });

describe("undo across chunks and erasing", () => {
  it("each undo reverses exactly one action and redo replays them", () => {
    const tab = createBoard("B").tabOrder[0];
    apply(commitStroke(tab, st("A", 0), 1000));
    apply(commitStroke(tab, st("B", 200), 7000)); // new chunk
    const chunks = Object.values(boardStore.getState().items).filter((i): i is InkChunk => i.kind === "ink");
    // an eraser drag across A: two samples, one undo step
    apply(eraseAt(chunks, { x: 30, y: 0 }, 6), { mergeKey: "erase-1" });
    apply(eraseAt(Object.values(boardStore.getState().items) as InkChunk[], { x: 60, y: 0 }, 6), { mergeKey: "erase-1" });
    sealHistory();
    expect(inkIds()).toEqual(["B"]);
    undo(); expect(inkIds()).toEqual(["A", "B"]);
    undo(); expect(inkIds()).toEqual(["A"]);
    undo(); expect(inkIds()).toEqual([]);
    redo(); redo(); redo();
    expect(inkIds()).toEqual(["B"]);
  });
});
