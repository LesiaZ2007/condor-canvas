import type { InkChunk, Item, Rect, Stroke } from "@/model/types";
import { newId } from "@/model/ids";
import { boardStore, nextZ, type Op } from "@/store/boardStore";

export const CHUNK_IDLE_MS = 4000;

type Open = { chunkId: string; lastAt: number; highlighter: boolean };
const open = new Map<string, Open>();

export function resetChunker(): void { open.clear(); }
/** Next stroke on this tab starts a fresh chunk (tool changes, selection moves). */
export function closeChunk(tabId: string): void { open.delete(tabId); }

export function strokeBounds(s: Stroke): Rect {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of s.points) {
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  const pad = s.size / 2 + 1;
  return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
}

export function chunkBounds(strokes: Stroke[]): Rect {
  const rs = strokes.map(strokeBounds);
  const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
  const r = Math.max(...rs.map((b) => b.x + b.w)), b = Math.max(...rs.map((q) => q.y + q.h));
  return { x, y, w: r - x, h: b - y };
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** "Writing" that highlights go under: pen ink and typed text notes. */
const isPenChunk = (i: Item) => (i.kind === "ink" && i.strokes.some((s) => !s.highlighter)) || i.kind === "text";

/**
 * Highlights go under pen writing they cross but above the cards (photos, notes) beneath them:
 * just below the lowest overlapping pen chunk that sits above every overlapping card. Otherwise on top.
 */
export function highlightZ(tabId: string, bounds: Rect): number {
  const under = Object.values(boardStore.getState().items).filter((i) => i.tabId === tabId && overlaps(i, bounds));
  const cards = under.filter((i) => i.kind !== "ink" && i.kind !== "arrow" && i.kind !== "text" && i.kind !== "frame");
  const floor = cards.length ? Math.max(...cards.map((i) => i.z)) : -Infinity;
  const pens = under.filter((i) => isPenChunk(i) && i.z > floor);
  if (!pens.length) return nextZ(tabId);
  const lowest = Math.min(...pens.map((i) => i.z));
  return floor === -Infinity ? lowest - 0.5 : (floor + lowest) / 2;
}

/** Appends to this tab's open chunk when recent and same tool, else starts a new chunk. */
export function commitStroke(tabId: string, stroke: Stroke, now: number): Op[] {
  const o = open.get(tabId);
  const existing = o ? boardStore.getState().items[o.chunkId] : undefined;
  const reuse = o && existing && existing.kind === "ink" && now - o.lastAt < CHUNK_IDLE_MS && o.highlighter === stroke.highlighter;
  let chunk: InkChunk;
  if (reuse) {
    const strokes = [...(existing as InkChunk).strokes, stroke];
    chunk = { ...(existing as InkChunk), strokes, ...chunkBounds(strokes) };
    // a highlight that now also crosses writing drops below it
    if (stroke.highlighter) chunk.z = Math.min(chunk.z, highlightZ(tabId, chunkBounds([stroke])));
  } else {
    chunk = {
      id: newId(), tabId, kind: "ink", strokes: [stroke], ...chunkBounds([stroke]),
      z: stroke.highlighter ? highlightZ(tabId, chunkBounds([stroke])) : nextZ(tabId), rot: 0, updatedAt: 0,
    };
  }
  open.set(tabId, { chunkId: chunk.id, lastAt: now, highlighter: stroke.highlighter });
  return [{ t: "put", item: chunk }];
}
