import type { InkChunk, Rect, Stroke } from "@/model/types";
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

/** Appends to this tab's open chunk when recent and same tool, else starts a new chunk. */
export function commitStroke(tabId: string, stroke: Stroke, now: number): Op[] {
  const o = open.get(tabId);
  const existing = o ? boardStore.getState().items[o.chunkId] : undefined;
  const reuse = o && existing && existing.kind === "ink" && now - o.lastAt < CHUNK_IDLE_MS && o.highlighter === stroke.highlighter;
  let chunk: InkChunk;
  if (reuse) {
    const strokes = [...(existing as InkChunk).strokes, stroke];
    chunk = { ...(existing as InkChunk), strokes, ...chunkBounds(strokes) };
  } else {
    chunk = {
      id: newId(), tabId, kind: "ink", strokes: [stroke], ...chunkBounds([stroke]),
      z: nextZ(tabId), rot: 0, updatedAt: 0,
    };
  }
  open.set(tabId, { chunkId: chunk.id, lastAt: now, highlighter: stroke.highlighter });
  return [{ t: "put", item: chunk }];
}
