"use client";
import type { ArrowItem, Endpoint, Item, ShapeItem, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, itemsForTab, nextZ, useBoardStore } from "@/store/boardStore";
import { registerTool, toolStore, type ToolContext } from "@/canvas/tools";
import { arrowEnds, arrowPath, shapeRect } from "./arrows";

export function ShapeView({ item }: { item: ShapeItem }) {
  const sw = 2;
  return (
    <svg width={item.w} height={item.h} style={{ overflow: "visible", display: "block" }}>
      {item.shape === "rect" && <rect x={sw / 2} y={sw / 2} width={Math.max(0, item.w - sw)} height={Math.max(0, item.h - sw)} rx={3}
        fill={item.fill ?? "none"} stroke={item.stroke} strokeWidth={sw} />}
      {item.shape === "ellipse" && <ellipse cx={item.w / 2} cy={item.h / 2} rx={Math.max(0, item.w / 2 - sw / 2)} ry={Math.max(0, item.h / 2 - sw / 2)}
        fill={item.fill ?? "none"} stroke={item.stroke} strokeWidth={sw} />}
      {item.shape === "line" && <line x1={item.flip ? item.w : 0} y1={0} x2={item.flip ? 0 : item.w} y2={item.h} stroke={item.stroke} strokeWidth={sw} strokeLinecap="round" />}
    </svg>
  );
}

export function ArrowView({ item, hand }: { item: ArrowItem; hand: boolean }) {
  const items = useBoardStore((s) => s.items);
  const [f, t] = arrowEnds(item, items);
  const { d, head } = arrowPath(f, t, item.id, hand);
  return (
    <svg className="pb-arrow" style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "visible" }}>
      <path d={d} fill="none" stroke={item.stroke} strokeWidth={2} strokeLinecap="round" />
      <path d={head} fill="none" stroke={item.stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

let shiftHeld = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => { if (e.key === "Shift") shiftHeld = true; });
  window.addEventListener("keyup", (e) => { if (e.key === "Shift") shiftHeld = false; });
  window.addEventListener("blur", () => { shiftHeld = false; });
}

function attachable(tabId: string, p: Vec): Item | undefined {
  const items = itemsForTab(tabId);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.kind === "ink" || it.kind === "arrow") continue;
    if (p.x >= it.x && p.x <= it.x + it.w && p.y >= it.y && p.y <= it.y + it.h) return it;
  }
}

let start: Vec | null = null;
let fromEp: Endpoint | null = null;

registerTool("shape", {
  down(ctx, e) { start = ctx.toWorld(e); },
  move(ctx, e) {
    if (!start) return;
    const s = toolStore.getState();
    const end = ctx.toWorld(e);
    const kind = s.shapeKind;
    const r = { ...shapeRect(start, end, kind !== "line" && shiftHeld), flip: kind === "line" && (end.x - start.x) * (end.y - start.y) < 0 };
    ctx.setPreview(
      <div style={{ position: "absolute", left: r.x, top: r.y, width: Math.abs(r.w), height: Math.abs(r.h) }}>
        <ShapeView item={{ id: "p", tabId: "", kind: "shape", shape: kind, stroke: s.penColor, fill: null, ...r, z: 0, rot: 0, updatedAt: 0 }} />
      </div>,
    );
  },
  up(ctx, e) {
    ctx.setPreview(null);
    if (!start) return;
    const s = toolStore.getState();
    const end = ctx.toWorld(e);
    const kind = s.shapeKind;
    const r = { ...shapeRect(start, end, kind !== "line" && shiftHeld), flip: kind === "line" && (end.x - start.x) * (end.y - start.y) < 0 };
    start = null;
    if (Math.hypot(r.w, r.h) < 6) return;
    apply([{ t: "put", item: { id: newId(), tabId: ctx.tabId, kind: "shape", shape: kind, stroke: s.penColor, fill: null, ...r, z: nextZ(ctx.tabId), rot: 0, updatedAt: 0 } }]);
  },
});

function arrowItem(ctx: ToolContext, from: Endpoint, to: Endpoint, stroke: string, id = newId()): ArrowItem {
  return { id, tabId: ctx.tabId, kind: "arrow", from, to, stroke, x: 0, y: 0, w: 0, h: 0, z: nextZ(ctx.tabId), rot: 0, updatedAt: 0 };
}

registerTool("arrow", {
  down(ctx, e) {
    start = ctx.toWorld(e);
    const hit = attachable(ctx.tabId, start);
    fromEp = hit ? { itemId: hit.id } : { point: start };
  },
  move(ctx, e) {
    if (!start || !fromEp) return;
    const p = ctx.toWorld(e);
    const hit = attachable(ctx.tabId, p);
    const preview = arrowItem(ctx, fromEp, hit ? { itemId: hit.id } : { point: p }, toolStore.getState().penColor, "preview");
    ctx.setPreview(<ArrowView item={preview} hand={false} />);
  },
  up(ctx, e) {
    ctx.setPreview(null);
    if (!start || !fromEp) return;
    const p = ctx.toWorld(e);
    const hit = attachable(ctx.tabId, p);
    const to: Endpoint = hit ? { itemId: hit.id } : { point: p };
    const same = "itemId" in fromEp && "itemId" in to && fromEp.itemId === to.itemId;
    const tiny = Math.hypot(p.x - start.x, p.y - start.y) < 12;
    const from = fromEp;
    start = null; fromEp = null;
    if (same || tiny) return;
    const a = arrowItem(ctx, from, to, toolStore.getState().penColor);
    apply([{ t: "put", item: a }]);
  },
});
