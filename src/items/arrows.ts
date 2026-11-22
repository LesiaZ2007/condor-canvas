import type { ArrowItem, Endpoint, Item, Rect, Vec } from "@/model/types";
import type { Op } from "@/store/boardStore";

const centerOf = (it: Item): Vec => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 });

function anchor(ep: Endpoint, items: Record<string, Item>): Vec | null {
  if ("point" in ep) return ep.point;
  const it = items[ep.itemId];
  return it ? centerOf(it) : null;
}

/** Point ends are themselves; attached ends land on the item's box edge along the line toward `toward`. */
export function resolveEndpoint(ep: Endpoint, items: Record<string, Item>, toward: Vec): Vec {
  if ("point" in ep) return ep.point;
  const it = items[ep.itemId];
  if (!it) return toward;
  const c = centerOf(it);
  const dx = toward.x - c.x, dy = toward.y - c.y;
  if (!dx && !dy) return c;
  const t = Math.min(dx ? it.w / 2 / Math.abs(dx) : Infinity, dy ? it.h / 2 / Math.abs(dy) : Infinity);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

export function arrowEnds(a: ArrowItem, items: Record<string, Item>): [Vec, Vec] {
  const fromC = anchor(a.from, items) ?? { x: a.x, y: a.y };
  const toC = anchor(a.to, items) ?? { x: a.x + a.w, y: a.y + a.h };
  return [resolveEndpoint(a.from, items, toC), resolveEndpoint(a.to, items, fromC)];
}

/** Arrows attached to items being deleted keep their current end positions as fixed points. */
export function detachArrows(deleted: Set<string>, items: Record<string, Item>): Op[] {
  const ops: Op[] = [];
  for (const it of Object.values(items)) {
    if (it.kind !== "arrow" || deleted.has(it.id)) continue;
    const hitsFrom = "itemId" in it.from && deleted.has(it.from.itemId);
    const hitsTo = "itemId" in it.to && deleted.has(it.to.itemId);
    if (!hitsFrom && !hitsTo) continue;
    const [f, t] = arrowEnds(it, items);
    ops.push({ t: "put", item: { ...it, from: hitsFrom ? { point: f } : it.from, to: hitsTo ? { point: t } : it.to } });
  }
  return ops;
}

export function shapeRect(a: Vec, b: Vec, square: boolean): Rect {
  let w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  if (square) w = h = Math.max(w, h);
  return { x: b.x < a.x ? a.x - w : a.x, y: b.y < a.y ? a.y - h : a.y, w, h };
}

/** A gentle, consistent bow so arrows look drawn rather than ruled. */
export function arrowPath(from: Vec, to: Vec, id: string, hand: boolean): { d: string; head: string } {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const bow = hand ? (((id.charCodeAt(0) + id.charCodeAt(1)) % 2 ? 1 : -1) * Math.min(len * 0.08, 28)) : 0;
  const cx = (from.x + to.x) / 2 - (dy / len) * bow, cy = (from.y + to.y) / 2 + (dx / len) * bow;
  // head direction = tangent at the end of the quadratic curve
  const tx = to.x - cx, ty = to.y - cy, tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl, uy = ty / tl, s = 12;
  const h1 = { x: to.x - ux * s - uy * s * 0.55, y: to.y - uy * s + ux * s * 0.55 };
  const h2 = { x: to.x - ux * s + uy * s * 0.55, y: to.y - uy * s - ux * s * 0.55 };
  return {
    d: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`,
    head: `M ${h1.x} ${h1.y} L ${to.x} ${to.y} L ${h2.x} ${h2.y}`,
  };
}
