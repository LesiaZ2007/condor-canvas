import { describe, expect, it } from "vitest";
import { recognize } from "@/ink/recognize";

type P = [number, number, number];
const jitter = (i: number) => Math.sin(i * 12.9898) * 1.5;
const line = (a: [number, number], b: [number, number], n = 30): P[] =>
  Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / (n - 1) + jitter(i), a[1] + ((b[1] - a[1]) * i) / (n - 1) + jitter(i + 7), 0.5]);
const circle = (cx: number, cy: number, rx: number, ry: number, n = 60): P[] =>
  Array.from({ length: n + 2 }, (_, i) => { const t = (i / n) * Math.PI * 2; return [cx + Math.cos(t) * rx + jitter(i), cy + Math.sin(t) * ry + jitter(i + 3), 0.5]; });
const poly = (pts: [number, number][]): P[] => pts.slice(1).flatMap((p, i) => line(pts[i], p, 20));

describe("recognize", () => {
  it("a roughly straight stroke becomes a line", () => {
    expect(recognize(line([0, 0], [200, 40]))?.kind).toBe("line");
  });
  it("a closed round stroke becomes an ellipse", () => {
    const r = recognize(circle(100, 100, 80, 50));
    expect(r?.kind).toBe("ellipse");
  });
  it("a closed four-corner stroke becomes a rectangle", () => {
    expect(recognize(poly([[0, 0], [200, 0], [200, 120], [0, 120], [0, 4]]))?.kind).toBe("rect");
  });
  it("a closed three-corner stroke becomes a triangle", () => {
    expect(recognize(poly([[100, 0], [200, 170], [0, 170], [98, 4]]))?.kind).toBe("triangle");
  });
  it("a scribble is left alone", () => {
    const scribble: P[] = Array.from({ length: 80 }, (_, i) => [i * 3, Math.sin(i * 0.7) * 40 + Math.cos(i * 1.3) * 25, 0.5]);
    expect(recognize(scribble)).toBeNull();
  });
  it("recognised shapes come back as clean points", () => {
    const r = recognize(line([0, 0], [200, 40]))!;
    expect(r.points).toHaveLength(2);
  });
});
