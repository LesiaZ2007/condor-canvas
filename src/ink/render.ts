import { getStroke } from "perfect-freehand";
import type { Stroke } from "@/model/types";

/** Mouse and some styluses report a flat 0.5 (or 0); then we fake pressure from speed. */
export function needsSimulatedPressure(s: Stroke): boolean {
  const ps = s.points.map((p) => p[2]);
  return ps.every((p) => p === 0.5) || ps.every((p) => p === 0);
}

function toPath(pts: number[][]): string {
  if (pts.length === 0) return "";
  const d: (string | number)[] = ["M", pts[0][0].toFixed(2), pts[0][1].toFixed(2), "Q"];
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    d.push(x0.toFixed(2), y0.toFixed(2), ((x0 + x1) / 2).toFixed(2), ((y0 + y1) / 2).toFixed(2));
  }
  d.push("Z");
  return d.join(" ");
}

export function strokePath(s: Stroke, last = true): string {
  const outline = s.highlighter
    ? getStroke(s.points, { size: s.size, thinning: 0, smoothing: 0.5, streamline: 0.5, simulatePressure: false, last,
        start: { cap: true }, end: { cap: true } }) // rounded ends, like a real marker
    : s.snapped
      ? getStroke(s.points, { size: s.size, thinning: 0, smoothing: 0.1, streamline: 0, simulatePressure: false, last })
    : s.nib === "fine"
      ? getStroke(s.points, { size: s.size, thinning: 0.05, smoothing: 0.6, streamline: 0.5, simulatePressure: false, last })
      : s.nib === "brush"
        ? getStroke(s.points, { size: s.size * 1.4, thinning: 0.85, smoothing: 0.55, streamline: 0.45,
            simulatePressure: needsSimulatedPressure(s), last,
            start: { taper: s.size * 4 }, end: { taper: s.size * 6 } })
        : getStroke(s.points, { size: s.size, thinning: 0.6, smoothing: 0.5, streamline: 0.4,
            simulatePressure: needsSimulatedPressure(s), last });
  return toPath(outline);
}
