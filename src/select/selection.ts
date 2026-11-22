import type { Endpoint, InkChunk, Item, Stroke, Vec } from "@/model/types";
import { detachArrows } from "@/items/arrows";
import { newId } from "@/model/ids";
import type { Op } from "@/store/boardStore";
import { chunkBounds } from "@/ink/chunker";

export type StrokeRef = { chunkId: string; strokeId: string };
export type Selection = { itemIds: string[]; strokeRefs: StrokeRef[] };
export type Handle = "nw" | "ne" | "sw" | "se";
export const MIN_SIZE = 24;
export const emptySelection = (): Selection => ({ itemIds: [], strokeRefs: [] });

export function pointInPolygon(p: Vec, poly: Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Cards need all four corners inside; strokes need more than half their points inside. */
export function lassoHit(items: Item[], lasso: Vec[]): Selection {
  const sel = emptySelection();
  for (const it of items) {
    if (it.kind === "ink") {
      for (const s of it.strokes) {
        const inside = s.points.filter(([x, y]) => pointInPolygon({ x, y }, lasso)).length;
        if (inside / s.points.length > 0.5) sel.strokeRefs.push({ chunkId: it.id, strokeId: s.id });
      }
    } else {
      const corners = [{ x: it.x, y: it.y }, { x: it.x + it.w, y: it.y }, { x: it.x, y: it.y + it.h }, { x: it.x + it.w, y: it.y + it.h }];
      if (corners.every((c) => pointInPolygon(c, lasso))) sel.itemIds.push(it.id);
    }
  }
  return sel;
}

const shift = (s: Stroke, dx: number, dy: number): Stroke =>
  ({ ...s, points: s.points.map(([x, y, p]) => [x + dx, y + dy, p] as [number, number, number]) });

/**
 * Moves cards by dx, dy. Selected strokes are lifted out of their chunks into one new chunk
 * (keeping ids) so later moves of the same selection only touch that chunk.
 */
export function moveSelection(sel: Selection, dx: number, dy: number, items: Record<string, Item>): Op[] {
  const ops: Op[] = [];
  for (const id of sel.itemIds) {
    const it = items[id];
    if (!it) continue;
    if (it.kind === "arrow") {
      const sh = (e: Endpoint): Endpoint => ("point" in e ? { point: { x: e.point.x + dx, y: e.point.y + dy } } : e);
      ops.push({ t: "put", item: { ...it, x: it.x + dx, y: it.y + dy, from: sh(it.from), to: sh(it.to) } });
    } else if (it.kind === "ink") {
      ops.push({ t: "put", item: { ...it, x: it.x + dx, y: it.y + dy, strokes: it.strokes.map((s) => shift(s, dx, dy)) } });
    } else ops.push({ t: "put", item: { ...it, x: it.x + dx, y: it.y + dy } });
  }
  if (sel.strokeRefs.length === 0) return ops;
  const byChunk = new Map<string, Set<string>>();
  for (const r of sel.strokeRefs) {
    if (!byChunk.has(r.chunkId)) byChunk.set(r.chunkId, new Set());
    byChunk.get(r.chunkId)!.add(r.strokeId);
  }
  // Already a single chunk holding exactly the selected strokes: just shift it.
  if (byChunk.size === 1) {
    const [cid, ids] = [...byChunk][0];
    const c = items[cid] as InkChunk | undefined;
    if (c && c.strokes.length === ids.size) {
      const strokes = c.strokes.map((s) => shift(s, dx, dy));
      return [...ops, { t: "put", item: { ...c, strokes, ...chunkBounds(strokes) } }];
    }
  }
  const moved: Stroke[] = [];
  let tabId = "", z = 0;
  for (const [cid, ids] of byChunk) {
    const c = items[cid] as InkChunk | undefined;
    if (!c) continue;
    tabId = c.tabId; z = Math.max(z, c.z);
    const keep = c.strokes.filter((s) => !ids.has(s.id));
    moved.push(...c.strokes.filter((s) => ids.has(s.id)).map((s) => shift(s, dx, dy)));
    ops.push(keep.length ? { t: "put", item: { ...c, strokes: keep, ...chunkBounds(keep) } } : { t: "del", id: c.id });
  }
  if (moved.length) {
    ops.push({ t: "put", item: { id: newId(), tabId, kind: "ink", strokes: moved, ...chunkBounds(moved), z, rot: 0, updatedAt: 0 } });
  }
  return ops;
}

/** After a lifted move, refs must point at the chunk that now holds the strokes. */
export function remapRefs(sel: Selection, ops: Op[]): Selection {
  const where = new Map<string, string>();
  for (const o of ops) if (o.t === "put" && o.item.kind === "ink") for (const s of o.item.strokes) where.set(s.id, o.item.id);
  return { itemIds: sel.itemIds, strokeRefs: sel.strokeRefs.map((r) => ({ chunkId: where.get(r.strokeId) ?? r.chunkId, strokeId: r.strokeId })) };
}

export function resizeItem<T extends Item>(item: T, handle: Handle, pt: Vec, keepAspect: boolean): T {
  let l = item.x, t = item.y, r = item.x + item.w, b = item.y + item.h;
  if (handle.includes("w")) l = Math.min(pt.x, r - MIN_SIZE); else r = Math.max(pt.x, l + MIN_SIZE);
  if (handle.includes("n")) t = Math.min(pt.y, b - MIN_SIZE); else b = Math.max(pt.y, t + MIN_SIZE);
  let w = r - l, h = b - t;
  if (keepAspect) {
    const ratio = item.w / item.h;
    if (w / h > ratio) h = w / ratio; else w = h * ratio;
    if (handle.includes("w")) l = r - w;
    if (handle.includes("n")) t = b - h;
  }
  return { ...item, x: l, y: t, w, h };
}

export function deleteSelection(sel: Selection, items: Record<string, Item>): Op[] {
  const ops: Op[] = [
    ...detachArrows(new Set(sel.itemIds), items),
    ...sel.itemIds.filter((id) => items[id]).map((id): Op => ({ t: "del", id })),
  ];
  const byChunk = new Map<string, Set<string>>();
  for (const r of sel.strokeRefs) {
    if (!byChunk.has(r.chunkId)) byChunk.set(r.chunkId, new Set());
    byChunk.get(r.chunkId)!.add(r.strokeId);
  }
  for (const [cid, ids] of byChunk) {
    const c = items[cid] as InkChunk | undefined;
    if (!c) continue;
    const keep = c.strokes.filter((s) => !ids.has(s.id));
    ops.push(keep.length ? { t: "put", item: { ...c, strokes: keep, ...chunkBounds(keep) } } : { t: "del", id: cid });
  }
  return ops;
}
