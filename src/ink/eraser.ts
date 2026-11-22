import type { InkChunk, Stroke, Vec } from "@/model/types";
import type { Op } from "@/store/boardStore";
import { chunkBounds } from "./chunker";

function segDist(p: Vec, a: [number, number, number], b: [number, number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a[0] + t * dx), p.y - (a[1] + t * dy));
}

export function strokeHit(s: Stroke, p: Vec, radius: number): boolean {
  const r = radius + s.size / 2;
  if (s.points.length === 1) return Math.hypot(p.x - s.points[0][0], p.y - s.points[0][1]) <= r;
  for (let i = 1; i < s.points.length; i++) if (segDist(p, s.points[i - 1], s.points[i]) <= r) return true;
  return false;
}

/** Erases along the segment from → to, sampled at the eraser radius so fast swipes miss nothing. */
export function eraseAlong(chunks: InkChunk[], from: Vec, to: Vec, radius: number): Op[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / Math.max(radius, 1)));
  let current = chunks;
  const out = new Map<string, Op>();
  for (let i = 0; i <= steps; i++) {
    const p = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
    for (const op of eraseAt(current, p, radius)) {
      out.set(op.t === "put" ? op.item.id : (op as { id: string }).id, op);
      current = current.flatMap((c) => {
        if (op.t === "del" && op.id === c.id) return [];
        if (op.t === "put" && op.item.id === c.id) return [op.item as InkChunk];
        return [c];
      });
    }
  }
  return [...out.values()];
}

/** Stroke eraser: removes whole strokes passing within `radius` of `pt`. */
export function eraseAt(chunks: InkChunk[], pt: Vec, radius: number): Op[] {
  const ops: Op[] = [];
  for (const c of chunks) {
    if (c.kind !== "ink") continue;
    if (pt.x < c.x - radius || pt.x > c.x + c.w + radius || pt.y < c.y - radius || pt.y > c.y + c.h + radius) continue;
    const keep = c.strokes.filter((s) => !strokeHit(s, pt, radius));
    if (keep.length === c.strokes.length) continue;
    ops.push(keep.length ? { t: "put", item: { ...c, strokes: keep, ...chunkBounds(keep) } } : { t: "del", id: c.id });
  }
  return ops;
}
