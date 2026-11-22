import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@/ink/penTool";
import { toolHandler, type ToolContext } from "@/canvas/tools";
import { addTab, boardStore, createBoard, resetStore } from "@/store/boardStore";
import type { PointerLike } from "@/input/pointerRouter";
import type { InkChunk } from "@/model/types";

const ev = (x: number, y: number): PointerLike => ({ pointerId: 1, pointerType: "pen", x, y, pressure: 0.5, buttons: 1, timeStamp: 0 });

describe("holding the highlighter still at the end of a stroke", () => {
  let ctx: ToolContext;
  beforeEach(() => {
    resetStore(); vi.useFakeTimers();
    const b = createBoard("B");
    const tabId = Object.values(boardStore.getState().tabs).find((t) => t.boardId === b.id)?.id ?? addTab(b.id, "Main").id;
    ctx = { tabId, camera: { x: 0, y: 0, zoom: 1 }, toWorld: (e) => ({ x: e.x, y: e.y }), setPreview: () => {} };
  });
  afterEach(() => vi.useRealTimers());

  const strokePoints = () => (Object.values(boardStore.getState().items).find((i) => i.kind === "ink") as InkChunk).strokes[0].points;

  it("straightens it into a neat line from start to end", () => {
    const h = toolHandler("highlighter")!;
    h.down(ctx, ev(0, 0));
    for (let x = 10; x <= 200; x += 10) h.move(ctx, ev(x, x % 20 === 0 ? 6 : -5)); // wobbly
    vi.advanceTimersByTime(700);
    h.up(ctx, ev(200, 6));
    const pts = strokePoints();
    const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1];
    expect([x0, y0]).toEqual([0, 0]);
    expect(x1).toBe(200);
    for (const [x, y] of pts) expect(Math.abs(y - (y0 + (y1 - y0) * (x - x0) / (x1 - x0)))).toBeLessThan(0.01);
  });

  it("without holding, the stroke stays as drawn", () => {
    const h = toolHandler("highlighter")!;
    h.down(ctx, ev(0, 0));
    for (let x = 10; x <= 200; x += 10) h.move(ctx, ev(x, x % 20 === 0 ? 6 : -5));
    h.up(ctx, ev(200, 6));
    expect(strokePoints().some(([, y]) => y === -5)).toBe(true);
  });
});
