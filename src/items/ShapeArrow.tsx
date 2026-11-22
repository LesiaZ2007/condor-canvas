"use client";
import type { ArrowItem, Endpoint, Item, ShapeItem, ShapeKind, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore, itemsForTab, nextZ, useBoardStore } from "@/store/boardStore";
import { openPanel } from "@/select/selectTool";
import { registerTool, setTool, toolStore, type ToolContext } from "@/canvas/tools";
import { arrowEnds, arrowPath, shapeRect } from "./arrows";
import { bubblePath, shapePoints } from "./shapeGeometry";
import { isShiftHeld } from "@/input/keys";
import { paint } from "@/ui/colors";

export function ShapeView({ item }: { item: ShapeItem }) {
  const sw = item.strokeWidth ?? 2;
  const { w, h } = item;
  const common = {
    fill: item.fill ?? "none", stroke: paint(item.stroke), strokeWidth: sw, strokeLinejoin: "round" as const, strokeLinecap: "round" as const,
    strokeDasharray: item.dash ? `${sw * 3} ${sw * 2.5}` : undefined, vectorEffect: "non-scaling-stroke" as const,
  };
  const inset = (pts: [number, number][]) => pts.map(([x, y]) => `${sw / 2 + x * (1 - sw / Math.max(w, 1))},${sw / 2 + y * (1 - sw / Math.max(h, 1))}`).join(" ");
  let body;
  switch (item.shape) {
    case "rect": case "round":
      body = <rect x={sw / 2} y={sw / 2} width={Math.max(0, w - sw)} height={Math.max(0, h - sw)} rx={item.shape === "round" ? Math.min(w, h) * 0.18 : 3} {...common} />; break;
    case "ellipse":
      body = <ellipse cx={w / 2} cy={h / 2} rx={Math.max(0, w / 2 - sw / 2)} ry={Math.max(0, h / 2 - sw / 2)} {...common} />; break;
    case "line":
      body = <line x1={item.flip ? w : 0} y1={0} x2={item.flip ? 0 : w} y2={h} {...common} fill="none" />; break;
    case "bubble":
      body = <path d={bubblePath(w, h)} {...common} />; break;
    default:
      body = <polygon points={inset(shapePoints(item.shape, w, h))} {...common} />;
  }
  return <svg width={w} height={h} style={{ overflow: "visible", display: "block" }}>{body}</svg>;
}

export function ArrowView({ item, hand }: { item: ArrowItem; hand: boolean }) {
  const items = useBoardStore((s) => s.items);
  const [f, t] = arrowEnds(item, items);
  const { d, head } = arrowPath(f, t, item.id, hand);
  return (
    <svg className="pb-arrow" style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "visible" }}>
      <path d={d} fill="none" stroke={paint(item.stroke)} strokeWidth={2} strokeLinecap="round" />
      <path d={head} fill="none" stroke={paint(item.stroke)} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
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
  cancel(ctx) { ctx.setPreview(null); start = null; fromEp = null; },
  down(ctx, e) { start = ctx.toWorld(e); },
  move(ctx, e) {
    if (!start) return;
    const s = toolStore.getState();
    const end = ctx.toWorld(e);
    const kind = s.shapeKind;
    const r = { ...shapeRect(start, end, kind !== "line" && isShiftHeld()), flip: kind === "line" && (end.x - start.x) * (end.y - start.y) < 0 };
    if (kind === "area") { ctx.setPreview(<div className="pb-area pb-area--preview" style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h }} />); return; }
    ctx.setPreview(
      <div style={{ position: "absolute", left: r.x, top: r.y, width: Math.abs(r.w), height: Math.abs(r.h) }}>
        <ShapeView item={{ id: "p", tabId: "", kind: "shape", shape: kind as ShapeKind, stroke: s.penColor, fill: kind === "line" ? null : s.shapeFill, strokeWidth: s.shapeWidth, dash: s.shapeDash, ...r, z: 0, rot: 0, updatedAt: 0 }} />
      </div>,
    );
  },
  up(ctx, e) {
    ctx.setPreview(null);
    if (!start) return;
    const s = toolStore.getState();
    const end = ctx.toWorld(e);
    const kind = s.shapeKind;
    const r = { ...shapeRect(start, end, kind !== "line" && isShiftHeld()), flip: kind === "line" && (end.x - start.x) * (end.y - start.y) < 0 };
    start = null;
    if (Math.hypot(r.w, r.h) < 6) return;
    if (kind === "area") {
      if (r.w < 40 || r.h < 40) return;
      const id = newId();
      const n = Object.values(boardStore.getState().items).filter((i) => i.kind === "frame" && i.tabId === ctx.tabId).length + 1;
      const z = Math.min(0, ...Object.values(boardStore.getState().items).filter((i) => i.tabId === ctx.tabId).map((i) => i.z)) - 1;
      apply([{ t: "put", item: { id, tabId: ctx.tabId, kind: "frame", name: `Area ${n}`, x: r.x, y: r.y, w: r.w, h: r.h, z, rot: 0, updatedAt: 0 } }]);
      setTool("select");
      openPanel("area", { itemIds: [id], strokeRefs: [] });
      return;
    }
    apply([{ t: "put", item: { id: newId(), tabId: ctx.tabId, kind: "shape", shape: kind as ShapeKind, stroke: s.penColor, fill: kind === "line" ? null : s.shapeFill, strokeWidth: s.shapeWidth, dash: s.shapeDash, ...r, z: nextZ(ctx.tabId), rot: 0, updatedAt: 0 } }]);
  },
});

function arrowItem(ctx: ToolContext, from: Endpoint, to: Endpoint, stroke: string, id = newId()): ArrowItem {
  return { id, tabId: ctx.tabId, kind: "arrow", from, to, stroke, x: 0, y: 0, w: 0, h: 0, z: nextZ(ctx.tabId), rot: 0, updatedAt: 0 };
}

registerTool("arrow", {
  cancel(ctx) { ctx.setPreview(null); start = null; fromEp = null; },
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
