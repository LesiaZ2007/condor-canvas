import { describe, expect, it } from "vitest";
import { gridSize, PAPERS } from "@/canvas/grid";

describe("paper backgrounds", () => {
  it("each paper's pattern scales with zoom", () => {
    expect(gridSize("dots", 1)).toBe("22px 22px");
    expect(gridSize("lines", 2)).toBe("44px 44px, 44px 44px");
    // lined paper: one rule every 32 board units
    expect(gridSize("ruled", 0.5)).toBe("16px 16px");
    // graph paper: a heavier line every 5 squares, over the fine squares
    expect(gridSize("graph", 1)).toBe("110px 110px, 110px 110px, 22px 22px, 22px 22px");
  });

  it("the paper menu offers every style, with plain names", () => {
    expect(PAPERS.map(([v]) => v)).toEqual(["dots", "lines", "graph", "ruled", "none"]);
    expect(PAPERS.map(([, l]) => l)).toEqual(["Dots", "Squares", "Graph", "Lined", "Blank"]);
  });
});
