import { describe, expect, it } from "vitest";
import { gridPeriod, gridSize, paperOffset, PAPERS } from "@/canvas/grid";

describe("paper backgrounds", () => {
  it("each paper's pattern scales with zoom", () => {
    expect(gridSize("dots", 1)).toBe("22px 22px");
    expect(gridSize("lines", 2)).toBe("44px 44px, 44px 44px");
    // lined paper: one rule every 32 board units
    expect(gridSize("ruled", 0.5)).toBe("16px 16px");
    // graph paper: a heavier line every 5 squares, over the fine squares
    expect(gridSize("graph", 1)).toBe("110px 110px, 110px 110px, 22px 22px, 22px 22px");
  });

  it("the paper slides by less than one repeat, so it can be a layer just bigger than the screen", () => {
    // one repeat: 22 for dots and squares, 32 for lined, 110 (five squares) for graph paper
    expect(gridPeriod("dots")).toBe(22);
    expect(gridPeriod("ruled")).toBe(32);
    expect(gridPeriod("graph")).toBe(110);
    // camera at x = 50 board units, zoom 1: the pattern is shifted left by 50, i.e. by 6 within a 22 repeat
    expect(paperOffset(50, 1, 22)).toBeCloseTo(-6);
    expect(paperOffset(-5, 2, 22)).toBeCloseTo(-12); // shifted right by 10 → -12 within a 22 px repeat
    expect(paperOffset(0, 1, 22)).toBeCloseTo(0);
    for (const x of [-1000, -3.5, 0, 17, 999]) {
      const o = paperOffset(x, 0.7, 22 * 0.7);
      expect(o).toBeLessThanOrEqual(0);
      expect(o).toBeGreaterThan(-22 * 0.7);
      // same pattern as sliding the whole way: differs by whole repeats
      const whole = -x * 0.7;
      expect(Math.abs(((whole - o) / (22 * 0.7)) - Math.round((whole - o) / (22 * 0.7)))).toBeLessThan(1e-6);
    }
  });

  it("the paper menu offers every style, with plain names", () => {
    expect(PAPERS.map(([v]) => v)).toEqual(["dots", "lines", "graph", "ruled", "none"]);
    expect(PAPERS.map(([, l]) => l)).toEqual(["Dots", "Squares", "Graph", "Lined", "Blank"]);
  });
});
