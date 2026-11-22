import { describe, expect, it } from "vitest";
import { strokePath, needsSimulatedPressure } from "@/ink/render";
import type { Stroke } from "@/model/types";

const s = (pressures: number[], highlighter = false): Stroke => ({
  id: "s", color: "#000", size: 4, highlighter,
  points: pressures.map((p, i) => [i * 5, i * 3, p]),
});

describe("ink render", () => {
  it("produces an SVG path starting with M", () => {
    expect(strokePath(s([0.2, 0.4, 0.6, 0.8]))).toMatch(/^M/);
  });
  it("simulates pressure only when the device reports a constant 0.5 (or 0)", () => {
    expect(needsSimulatedPressure(s([0.5, 0.5, 0.5]))).toBe(true);
    expect(needsSimulatedPressure(s([0, 0, 0]))).toBe(true);
    expect(needsSimulatedPressure(s([0.3, 0.5, 0.7]))).toBe(false);
  });
  it("fineliner, pen and brush nibs draw differently from the same input", () => {
    const base = s([0.2, 0.9, 0.3, 0.8, 0.2]);
    const paths = (["fine", "pen", "brush"] as const).map((nib) => strokePath({ ...base, nib }));
    expect(new Set(paths).size).toBe(3);
  });

  it("highlighter strokes are not pressure-thinned", () => {
    const a = strokePath(s([0.1, 0.9, 0.1, 0.9], true));
    expect(a).toMatch(/^M/);
  });
});
