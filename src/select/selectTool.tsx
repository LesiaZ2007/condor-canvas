"use client";
import { useEffect } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { InkChunk, Item, Rect, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore, itemsForTab, sealHistory, useBoardStore } from "@/store/boardStore";
import { registerTool, toolStore, type ToolContext } from "@/canvas/tools";
import { strokeBounds } from "@/ink/chunker";
import { editStore } from "@/items/textEditing";
import { arrowEnds } from "@/items/arrows";
import { areaHit, containedIn } from "@/items/areas";
import { angleFromPointer, rotatable, rotateHandlePos } from "./rotate";
import { isShiftHeld } from "@/input/keys";
import { videoInfo } from "@/items/video";
import { isTyping } from "@/input/typing";
import { eraseAlong, strokeHit } from "@/ink/eraser";
import {
  deleteSelection, emptySelection, lassoHit, moveSelection, remapRefs, resizeItem, type Handle, type Selection,
} from "./selection";

/** panel: which section of the floating selection bar is open (double-tap opens the main one). */
type SelState = { sel: Selection; lasso: Vec[] | null; panel: string | null; panelFor: string };
export const selStore = createStore<SelState>(() => ({ sel: emptySelection(), lasso: null, panel: null, panelFor: "" }));
export const selKey = (s: Selection) => s.itemIds.join(",") + "|" + s.strokeRefs.map((r) => r.strokeId).join(",");
// A panel closes for good as soon as the selection moves on, so reselecting later doesn't reopen it.
selStore.subscribe((s) => {
  if (s.panel && s.panelFor !== selKey(s.sel)) selStore.setState({ panel: null, panelFor: "" });
});

/** Opens a section of the selection bar for this selection (it closes by itself when the selection changes). */
export const openPanel = (panel: string | null, sel: Selection = selStore.getState().sel) =>
  selStore.setState({ sel, panel, panelFor: selKey(sel) });
const MAIN_PANEL: Partial<Record<string, string>> = { image: "border", link: "label", shape: "shape" };

/** Double-tap: type into notes, or open the main options for anything else. */
function openItem(id: string, kind: string | undefined): void {
  if (kind === "text" || kind === "sticky") editStore.setState({ editingId: id });
  else if (kind && MAIN_PANEL[kind]) openPanel(MAIN_PANEL[kind]!);
}
export const clearSelection = () => selStore.setState({ sel: emptySelection(), lasso: null, panel: null });
export const isEmpty = (s: Selection) => s.itemIds.length === 0 && s.strokeRefs.length === 0;

export function selectionBounds(sel: Selection, items: Record<string, Item>): Rect | null {
  const rs: Rect[] = [];
  for (const id of sel.itemIds) {
    const it = items[id];
    if (it?.kind === "arrow") {
      const [f, t] = arrowEnds(it, items);
      rs.push({ x: Math.min(f.x, t.x), y: Math.min(f.y, t.y), w: Math.abs(t.x - f.x), h: Math.abs(t.y - f.y) });
    } else if (it) rs.push(it);
  }
  for (const r of sel.strokeRefs) {
    const c = items[r.chunkId] as InkChunk | undefined;
    const s = c?.strokes.find((x) => x.id === r.strokeId);
    if (s) rs.push(strokeBounds(s));
  }
  if (!rs.length) return null;
  const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
  return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
}

export function hitTest(tabId: string, p: Vec, tol: number): Selection | null {
  const items = itemsForTab(tabId);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.kind === "ink") {
      const s = [...it.strokes].reverse().find((st) => strokeHit(st, p, tol));
      if (s) return { itemIds: [], strokeRefs: [{ chunkId: it.id, strokeId: s.id }] };
    } else if (it.kind === "frame") {
      if (areaHit(it, p, tol)) return { itemIds: [it.id], strokeRefs: [] };
    } else if (it.kind === "arrow") {
      const [f, t] = arrowEnds(it, boardStore.getState().items);
      if (strokeHit({ id: "", color: "", size: 2, highlighter: false, points: [[f.x, f.y, 0], [t.x, t.y, 0]] }, p, tol * 1.5)) {
        return { itemIds: [it.id], strokeRefs: [] };
      }
    } else if (p.x >= it.x && p.x <= it.x + it.w && p.y >= it.y && p.y <= it.y + it.h) {
      return { itemIds: [it.id], strokeRefs: [] };
    }
  }
  return null;
}

const HANDLES: Handle[] = ["nw", "ne", "sw", "se"];
const corner = (r: Rect, h: Handle): Vec => ({ x: h.includes("w") ? r.x : r.x + r.w, y: h.includes("n") ? r.y : r.y + r.h });
const resizable = (sel: Selection) =>
  sel.itemIds.length === 1 && sel.strokeRefs.length === 0 ? boardStore.getState().items[sel.itemIds[0]] : undefined;

let mode: "move" | "resize" | "rotate" | "lasso" | null = null;
const ROT_GAP = 30;
let last: Vec = { x: 0, y: 0 };
let handle: Handle = "se";
let dragKey = "";
let moved = false;
let lastTap = { id: "", t: 0 };
/** Things inside selected areas, carried along when the areas move. */
let carry: string[] = [];
const carriedBy = (sel: Selection, items: Record<string, Item>) => {
  const out = new Set<string>();
  for (const id of sel.itemIds) { const it = items[id]; if (it?.kind === "frame") for (const c of containedIn(it, items)) if (!sel.itemIds.includes(c)) out.add(c); }
  return [...out];
};

registerTool("select", {
  down(ctx: ToolContext, e) {
    const p = ctx.toWorld(e);
    const tol = 8 / ctx.camera.zoom;
    const { sel } = selStore.getState();
    const items = boardStore.getState().items;
    last = p; dragKey = newId(); moved = false;
    const one = resizable(sel);
    if (one && rotatable(one)) {
      const rh = rotateHandlePos(one, ROT_GAP / ctx.camera.zoom);
      if (Math.hypot(rh.x - p.x, rh.y - p.y) <= tol * 1.8) { mode = "rotate"; return; }
    }
    if (one && !one.rot) {
      const h = HANDLES.find((hd) => { const c = corner(one, hd); return Math.hypot(c.x - p.x, c.y - p.y) <= tol * 1.6; });
      if (h) { mode = "resize"; handle = h; return; }
    }
    const b = selectionBounds(sel, items);
    // inside a selected area only its outline/tag grab it; the inside belongs to its contents
    const onlyArea = sel.itemIds.length === 1 && sel.strokeRefs.length === 0 && items[sel.itemIds[0]]?.kind === "frame" ? items[sel.itemIds[0]] : undefined;
    const grabsSel = onlyArea?.kind === "frame" ? areaHit(onlyArea, p, tol) : true;
    if (grabsSel && b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      carry = carriedBy(sel, items);
      const id = sel.itemIds.length === 1 && sel.strokeRefs.length === 0 ? sel.itemIds[0] : "";
      const kind = id ? items[id]?.kind : undefined;
      if (id && lastTap.id === id && e.timeStamp - lastTap.t < 400) { openItem(id, kind); lastTap = { id: "", t: 0 }; mode = null; return; }
      lastTap = { id, t: e.timeStamp };
      mode = "move"; return;
    }
    const hit = hitTest(ctx.tabId, p, tol);
    if (hit) {
      const id = hit.itemIds[0];
      const kind = id ? items[id]?.kind : undefined;
      if (id && lastTap.id === id && e.timeStamp - lastTap.t < 400) { openItem(id, kind); lastTap = { id: "", t: 0 }; mode = null; return; }
      lastTap = { id: id ?? "", t: e.timeStamp };
      selStore.setState({ sel: hit }); carry = carriedBy(hit, items); mode = "move"; return;
    }
    // By finger, empty board pans (and clears the selection); with a pen or mouse it starts a lasso.
    if (e.pointerType === "touch") { selStore.setState({ sel: emptySelection(), lasso: null }); mode = null; return "pan"; }
    selStore.setState({ sel: emptySelection(), lasso: [p] });
    mode = "lasso";
  },
  cancel() {
    selStore.setState({ lasso: null });
    if (moved) sealHistory();
    mode = null;
  },
  move(ctx, e) {
    const p = ctx.toWorld(e);
    const st = selStore.getState();
    if (mode === "lasso" && st.lasso) { selStore.setState({ lasso: [...st.lasso, p] }); return; }
    if (mode === "move") {
      const dx = p.x - last.x, dy = p.y - last.y;
      if (!dx && !dy) return;
      const ops = moveSelection({ itemIds: [...st.sel.itemIds, ...carry], strokeRefs: st.sel.strokeRefs }, dx, dy, boardStore.getState().items);
      apply(ops, { mergeKey: dragKey });
      selStore.setState({ sel: remapRefs(st.sel, ops) });
      last = p; moved = true;
      return;
    }
    if (mode === "rotate") {
      const it = resizable(st.sel);
      if (!it) return;
      apply([{ t: "put", item: { ...it, rot: angleFromPointer(it, p, isShiftHeld()) } }], { mergeKey: dragKey });
      moved = true;
      return;
    }
    if (mode === "resize") {
      const it = resizable(st.sel);
      if (!it) return;
      apply([{ t: "put", item: resizeItem(it, handle, p, it.kind === "image" || (it.kind === "link" && !!videoInfo(it.url))) }], { mergeKey: dragKey });
      moved = true;
    }
  },
  up(ctx) {
    const st = selStore.getState();
    if (mode === "lasso" && st.lasso) {
      const sel = st.lasso.length > 2 ? lassoHit(itemsForTab(ctx.tabId), st.lasso) : emptySelection();
      selStore.setState({ sel, lasso: null });
    }
    if (moved) sealHistory();
    mode = null;
  },
});

let eraseKey = "";
let eraseLast: Vec = { x: 0, y: 0 };
const eraseHere = (ctx: ToolContext, p: Vec) => {
  const chunks = itemsForTab(ctx.tabId).filter((i): i is InkChunk => i.kind === "ink");
  apply(eraseAlong(chunks, eraseLast, p, 10 / ctx.camera.zoom), { mergeKey: eraseKey });
  eraseLast = p;
};
registerTool("eraser", {
  down(ctx, e) { eraseKey = newId(); eraseLast = ctx.toWorld(e); eraseHere(ctx, eraseLast); },
  move(ctx, e) { eraseHere(ctx, ctx.toWorld(e)); },
  up() { sealHistory(); },
  cancel() { sealHistory(); },
});

/** Selection outline, handles and lasso, in world space. */
export function SelectionOverlay({ tabId, zoom }: { tabId: string; zoom: number }) {
  const { sel, lasso } = useStore(selStore);
  const items = useBoardStore((s) => s.items);
  const tool = useStore(toolStore, (s) => s.tool);

  useEffect(() => { clearSelection(); }, [tabId]);
  useEffect(() => { if (tool !== "select") clearSelection(); }, [tool]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const s = selStore.getState().sel;
      if ((e.key === "Delete" || e.key === "Backspace") && !isEmpty(s)) {
        e.preventDefault();
        apply(deleteSelection(s, boardStore.getState().items));
        clearSelection();
      }
      if (e.key === "Escape") clearSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const b = selectionBounds(sel, items);
  const single = b && sel.itemIds.length === 1 && sel.strokeRefs.length === 0 ? items[sel.itemIds[0]] : undefined;
  const turn = rotatable(single) ? single!.rot || 0 : 0;
  const pad = 4 / zoom;
  const hs = 10 / zoom;
  return (
    <>
      {b && (
        <div className="pb-sel" style={{ left: b.x - pad, top: b.y - pad, width: b.w + pad * 2, height: b.h + pad * 2, borderWidth: 1.5 / zoom, rotate: turn ? `${turn}deg` : undefined }}>
          {rotatable(single) && (
            <span className="pb-sel__rot" style={{ height: ROT_GAP / zoom, top: -(ROT_GAP / zoom) - pad, borderLeftWidth: 1.5 / zoom }}>
              <span style={{ width: hs * 1.3, height: hs * 1.3, borderWidth: 1.5 / zoom, marginLeft: -(hs * 1.3) / 2 - 0.75 / zoom }} />
            </span>
          )}
          {single && !turn && HANDLES.map((h) => (
            <span key={h} className="pb-sel__handle" style={{
              width: hs, height: hs, borderWidth: 1.5 / zoom,
              left: h.includes("w") ? -hs / 2 : undefined, right: h.includes("e") ? -hs / 2 : undefined,
              top: h.includes("n") ? -hs / 2 : undefined, bottom: h.includes("s") ? -hs / 2 : undefined,
            }} />
          ))}
        </div>
      )}
      {lasso && lasso.length > 1 && (
        <svg className="pb-lasso" style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "visible" }}>
          <polygon points={lasso.map((p) => `${p.x},${p.y}`).join(" ")} strokeWidth={1.5 / zoom} strokeDasharray={`${5 / zoom} ${4 / zoom}`} />
        </svg>
      )}
    </>
  );
}
