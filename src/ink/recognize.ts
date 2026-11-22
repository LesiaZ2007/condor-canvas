type P = [number, number, number];
type XY = [number, number];
export type Recognized = { kind: "line" | "ellipse" | "rect" | "triangle"; points: XY[] };

function perp(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len;
}

/** Ramer–Douglas–Peucker simplification. */
function rdp(pts: XY[], eps: number): XY[] {
  if (pts.length < 3) return pts;
  let max = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perp(pts[i], pts[0], pts[pts.length - 1]);
    if (d > max) { max = d; idx = i; }
  }
  if (max <= eps) return [pts[0], pts[pts.length - 1]];
  return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
}

/** Like rdp, but for a closed loop: split at the point farthest from the start first. */
function rdpClosed(pts: XY[], eps: number): XY[] {
  let far = 0, idx = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (d > far) { far = d; idx = i; }
  }
  return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
}

const angleAt = (a: XY, b: XY, c: XY) => {
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1])) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
};

/** Turns a rough line, ellipse, rectangle or triangle into a clean one; anything else returns null. */
export function recognize(raw: P[]): Recognized | null {
  const pts: XY[] = raw.map(([x, y]) => [x, y]);
  if (pts.length < 4) return null;
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const D = Math.hypot(maxX - minX, maxY - minY);
  if (D < 12) return null;
  const start = pts[0], end = pts[pts.length - 1];
  const chord = Math.hypot(end[0] - start[0], end[1] - start[1]);

  // Line: nearly straight and not doubling back.
  const dev = Math.max(...pts.map((p) => perp(p, start, end)));
  if (chord > 0.85 * L && dev < 0.07 * chord) return { kind: "line", points: [start, end] };

  const closed = chord < 0.22 * D && L > 2 * D * 0.9;
  if (!closed) return null;

  const simplified = rdpClosed(pts, 0.08 * D);
  const corners = simplified.slice(0, -1).filter((_, i, arr) => i === 0 || Math.hypot(arr[i][0] - arr[0][0], arr[i][1] - arr[0][1]) > 0.12 * D);
  // Corners that are really sharp (not a smooth curve sampled coarsely).
  const sharp = corners.filter((c, i) => angleAt(corners[(i - 1 + corners.length) % corners.length], c, corners[(i + 1) % corners.length]) < 135);

  if (sharp.length === 3 && corners.length <= 4) return { kind: "triangle", points: [...sharp, sharp[0]] };
  if (sharp.length === 4 && corners.length <= 5) {
    const axisAligned = sharp.every((c, i) => {
      const n = sharp[(i + 1) % 4];
      const a = (Math.atan2(Math.abs(n[1] - c[1]), Math.abs(n[0] - c[0])) * 180) / Math.PI;
      return a < 12 || a > 78;
    });
    const pts4: XY[] = axisAligned ? [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]] : sharp;
    return { kind: "rect", points: [...pts4, pts4[0]] };
  }

  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, rx = (maxX - minX) / 2 || 1, ry = (maxY - minY) / 2 || 1;
  const err = pts.reduce((s, [x, y]) => s + Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1), 0) / pts.length;
  if (err < 0.12) {
    const n = 72;
    return { kind: "ellipse", points: Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] as XY;
    }) };
  }
  return null;
}
