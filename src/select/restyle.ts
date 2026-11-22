import type { ImageItem, InkChunk, Item, ShapeItem, StickyItem, TextFont, TextItem } from "@/model/types";
import type { Op } from "@/store/boardStore";
import { chunkBounds } from "@/ink/chunker";
import { markAll } from "@/items/textDoc";
import type { Selection } from "./selection";

export type StylePatch = {
  inkColor?: string;
  inkSize?: number;
  hlOpacity?: number;
  stickyColor?: string;
  stickyFont?: "hand" | "type";
  textFont?: TextFont;
  textSize?: number;
  textColor?: string;
  textBg?: string | null;
  textMark?: { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean };
  textAlign?: "left" | "center" | "right";
  textBlock?: "h" | "p" | "li";
  imageFrame?: "print" | "none" | "line" | "polaroid";
  imageFrameColor?: string;
  imageRadius?: number;
  shapeStroke?: string;
  shapeFill?: string | null;
  shapeWidth?: number;
  shapeDash?: boolean;
};

/** Applies a style change to whatever in the selection it fits: strokes take ink styles, stickies take sticky styles. */
export function restyleSelection(sel: Selection, items: Record<string, Item>, p: StylePatch): Op[] {
  const ops: Op[] = [];
  const hasInk = p.inkColor !== undefined || p.inkSize !== undefined || p.hlOpacity !== undefined;
  const hasSticky = p.stickyColor !== undefined || p.stickyFont !== undefined;

  if (p.shapeStroke !== undefined || p.shapeFill !== undefined || p.shapeWidth !== undefined || p.shapeDash !== undefined) {
    for (const id of sel.itemIds) {
      const it = items[id];
      if (it?.kind !== "shape") continue;
      const next: ShapeItem = { ...it };
      if (p.shapeStroke !== undefined) next.stroke = p.shapeStroke;
      if (p.shapeFill !== undefined) next.fill = p.shapeFill;
      if (p.shapeWidth !== undefined) next.strokeWidth = p.shapeWidth;
      if (p.shapeDash !== undefined) next.dash = p.shapeDash;
      ops.push({ t: "put", item: next });
    }
  }
  if (p.textFont !== undefined || p.textSize !== undefined || p.textColor !== undefined || p.textBg !== undefined || p.textMark || p.textAlign || p.textBlock) {
    for (const id of sel.itemIds) {
      const it = items[id];
      if (it?.kind !== "text") continue;
      const next: TextItem = { ...it };
      if (p.textFont !== undefined) next.font = p.textFont;
      if (p.textSize !== undefined) next.size = p.textSize;
      if (p.textColor !== undefined) next.color = p.textColor;
      if (p.textBg !== undefined) next.bg = p.textBg ?? undefined;
      if (p.textMark) next.doc = markAll(next.doc, p.textMark);
      if (p.textAlign) next.align = p.textAlign;
      if (p.textBlock) next.doc = next.doc.map((b) => ({ ...b, type: p.textBlock! }));
      ops.push({ t: "put", item: next });
    }
  }
  if (p.imageFrame !== undefined || p.imageFrameColor !== undefined || p.imageRadius !== undefined) {
    for (const id of sel.itemIds) {
      const it = items[id];
      if (it?.kind !== "image") continue;
      const next: ImageItem = { ...it };
      if (p.imageFrame !== undefined) next.frame = p.imageFrame;
      if (p.imageFrameColor !== undefined) next.frameColor = p.imageFrameColor;
      if (p.imageRadius !== undefined) next.radius = p.imageRadius;
      ops.push({ t: "put", item: next });
    }
  }
  if (hasSticky) {
    for (const id of sel.itemIds) {
      const it = items[id];
      if (it?.kind !== "sticky") continue;
      const next: StickyItem = { ...it };
      if (p.stickyColor !== undefined) next.color = p.stickyColor;
      if (p.stickyFont !== undefined) next.font = p.stickyFont;
      ops.push({ t: "put", item: next });
    }
  }
  if (hasInk) {
    const byChunk = new Map<string, Set<string>>();
    for (const r of sel.strokeRefs) {
      if (!byChunk.has(r.chunkId)) byChunk.set(r.chunkId, new Set());
      byChunk.get(r.chunkId)!.add(r.strokeId);
    }
    for (const [cid, ids] of byChunk) {
      const c = items[cid] as InkChunk | undefined;
      if (!c) continue;
      const strokes = c.strokes.map((s) => {
        if (!ids.has(s.id)) return s;
        const n = { ...s };
        if (p.inkColor !== undefined) n.color = p.inkColor;
        if (p.inkSize !== undefined) n.size = p.inkSize;
        if (p.hlOpacity !== undefined && s.highlighter) n.opacity = p.hlOpacity;
        return n;
      });
      ops.push({ t: "put", item: { ...c, strokes, ...chunkBounds(strokes) } });
    }
  }
  return ops;
}

/** Changes from one control on one selection merge into a single undo step until the pointer lifts. */
export function restyleMergeKey(sel: Selection, p: StylePatch): string {
  const who = [...sel.itemIds, ...sel.strokeRefs.map((r) => `${r.chunkId}/${r.strokeId}`)].sort().join(",");
  return `restyle:${Object.keys(p).sort().join("+")}:${who}`;
}
