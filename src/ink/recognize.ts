type P = [number, number, number];
type XY = [number, number];
export type Recognized = { kind: "line" | "ellipse" | "rect" | "triangle" | "pentagon" | "hexagon" | "star"; points: XY[] };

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

const centroid = (pts: XY[]): XY => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

/** Snaps the rotation so a corner points straight up when it nearly does. */
function fitRotation(c: XY, first: XY, n: number): number {
  let a = Math.atan2(first[1] - c[1], first[0] - c[0]);
  const step = (2 * Math.PI) / n;
  const up = -Math.PI / 2;
  const k = Math.round((a - up) / step);
  const snapped = up + k * step;
  if (Math.abs(a - snapped) < (12 * Math.PI) / 180) a = snapped;
  return a;
}

/** A regular n-gon fitted to rough corners: same centre, average radius, matching rotation. */
function regularPolygon(corners: XY[], n: number): XY[] {
  const c = centroid(corners);
  const r = corners.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / corners.length;
  const a0 = fitRotation(c, corners[0], n);
  const pts = Array.from({ length: n }, (_, i) => [c[0] + Math.cos(a0 + (i * 2 * Math.PI) / n) * r, c[1] + Math.sin(a0 + (i * 2 * Math.PI) / n) * r] as XY);
  return [...pts, pts[0]];
}

/** A clean five-point star outline from its (rough) outer points. */
function starPoints(outerPts: XY[]): XY[] {
  const c = centroid(outerPts);
  const r = outerPts.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / outerPts.length;
  const a0 = fitRotation(c, outerPts[0], 5);
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = a0 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.4 : r;
    return [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr] as XY;
  });
  return [...pts, pts[0]];
}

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

  const angles = corners.map((c, i) => angleAt(corners[(i - 1 + corners.length) % corners.length], c, corners[(i + 1) % corners.length]));
  // Five very sharp corners: a star drawn as one crossing line (pentagram).
  if (corners.length === 5 && angles.every((a) => a < 70)) return { kind: "star", points: starPoints(corners) };
  if (sharp.length === 5 && corners.length <= 6) return { kind: "pentagon", points: regularPolygon(corners, 5) };
  if (sharp.length === 6 && corners.length <= 7) return { kind: "hexagon", points: regularPolygon(corners, 6) };
  // Ten corners alternating far / near the centre: a star outline.
  if (corners.length >= 9 && corners.length <= 11) {
    const c = centroid(corners);
    const d = corners.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]));
    const outer = Math.max(...d);
    const far = d.map((x) => x > outer * 0.72);
    const alternates = far.every((f, i) => f !== far[(i + 1) % far.length]);
    if (alternates || far.filter(Boolean).length === 5) return { kind: "star", points: starPoints(corners.filter((_, i) => far[i])) };
  }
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
