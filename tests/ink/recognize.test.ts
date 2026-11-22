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
  const regular = (n: number, r = 100, rot = -Math.PI / 2): [number, number][] => {
    const pts = Array.from({ length: n }, (_, i) => [150 + Math.cos(rot + (i * 2 * Math.PI) / n) * r, 150 + Math.sin(rot + (i * 2 * Math.PI) / n) * r] as [number, number]);
    return [...pts, [pts[0][0] + 2, pts[0][1] + 3]];
  };
  it("a five-corner stroke becomes a regular pentagon", () => {
    const r = recognize(poly(regular(5)));
    expect(r?.kind).toBe("pentagon");
    expect(r!.points).toHaveLength(6);
  });
  it("a six-corner stroke becomes a regular hexagon", () => {
    expect(recognize(poly(regular(6)))?.kind).toBe("hexagon");
  });
  it("a star outline (ten alternating corners) becomes a star", () => {
    const pts: [number, number][] = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 42 : 100;
      return [150 + Math.cos(a) * r, 150 + Math.sin(a) * r];
    });
    expect(recognize(poly([...pts, [pts[0][0] + 2, pts[0][1] + 2]]))?.kind).toBe("star");
  });
  it("a five-point star drawn as one crossing line becomes a star", () => {
    const v = regular(5).slice(0, 5);
    const order = [0, 2, 4, 1, 3, 0].map((i) => v[i]);
    const r = recognize(poly([...order.slice(0, -1), [order[5][0] + 2, order[5][1] + 2]]));
    expect(r?.kind).toBe("star");
    expect(r!.points).toHaveLength(11);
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
