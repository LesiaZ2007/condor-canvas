"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isRenderAll, onFitRequest, onRenderAll, setPointerWorld, setViewCenter, setViewRect, takePendingFocus } from "./view";
import { fitCamera } from "@/items/areas";
import { usePasteAndDrop } from "@/input/usePaste";
import { useStore } from "zustand";
import { consumeTapEndedEdit, editStore, finishCurrentEdit, markTapEndedEdit } from "@/items/textEditing";
import type { Camera, Item } from "@/model/types";
import { apply, boardStore, itemsForTab, undo, redo, useBoardStore } from "@/store/boardStore";
import { createButtonHover, createMenuTaps, createPointerRouter, createStylusFix, type HoverAction, type PointerLike } from "@/input/pointerRouter";
import { screenToWorld, viewportWorldRect, zoomAt } from "./camera";
import { visibleItems } from "./culling";
import { wheelAction } from "./wheel";
import { gridPeriod, gridSize, paperOffset, type GridStyle } from "./grid";
import { stackOrder } from "./stack";
import { boundsOf } from "@/items/exportPlan";
import { isTyping } from "@/input/typing";
import { fingerPicked, fingersDraw, fingerSwitched, markPenSeen, penReturns, toolFor, toolHandler, toolStore, type ToolContext } from "./tools";
import { ItemView } from "./ItemView";
import { LiveInk } from "@/ink/penTool";
import { SelectionOverlay, hitTest, selStore } from "@/select/selectTool";
import { openMenu } from "@/ui/ContextMenu";
import { SelectionBar } from "@/ui/SelectionBar";

const toLike = (e: PointerEvent, rect: DOMRect): PointerLike => ({
  pointerId: e.pointerId,
  pointerType: (e.pointerType === "pen" || e.pointerType === "touch" ? e.pointerType : "mouse"),
  x: e.clientX - rect.left, y: e.clientY - rect.top,
  pressure: e.pressure, buttons: e.buttons, timeStamp: e.timeStamp,
});

/** The paper layer's size and pattern at a zoom: one repeat bigger than the screen each way. */
function paperSizing(style: GridStyle, zoom: number) {
  const period = gridPeriod(style) * zoom;
  return {
    width: `calc(100% + ${Math.ceil(period) + 1}px)`, height: `calc(100% + ${Math.ceil(period) + 1}px)`,
    backgroundSize: gridSize(style, zoom),
    ["--cc-grid-opacity" as string]: zoom < 0.35 ? "0" : "1",
  } as React.CSSProperties;
}

/** The point is on something that's already selected. */
function hitsSelection(tabId: string, at: { x: number; y: number }, tol: number) {
  const hit = hitTest(tabId, at, tol);
  const sel = selStore.getState().sel;
  return !!hit && (hit.itemIds.some((id) => sel.itemIds.includes(id)) ||
    hit.strokeRefs.some((h) => sel.strokeRefs.some((s) => s.strokeId === h.strokeId)));
}

export function Canvas({ tabId, gridStyle, hand = true, overlay }: { tabId: string; gridStyle: GridStyle; hand?: boolean; overlay?: ReactNode }) {
  const tab = useBoardStore((s) => s.tabs[tabId]);
  const itemsMap = useBoardStore((s) => s.items);
  const draft = useStore(editStore, (s) => s.draft);
  const activeTool = useStore(toolStore, (s) => s.tool);
  const [camera, setCamera] = useState<Camera>(() => tab?.camera ?? { x: 0, y: 0, zoom: 1 });
  const [size, setSize] = useState({ w: 1200, h: 800 });
  const [preview, setPreview] = useState<ReactNode>(null);
  const el = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  // The live camera lives in a ref and is painted straight onto the DOM every frame;
  // React state follows ~8 times a second, only to update which items are drawn.
  const camRef = useRef(camera);
  const raf = useRef(0);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const paintedZoom = useRef(0);
  // Panning only changes transforms (the board and the paper layer), so the browser never repaints;
  // sizes and zoom-dependent styles are touched only when the zoom changes.
  const paint = useCallback(() => {
    raf.current = 0;
    const c = camRef.current, w = world.current, p = paper.current, m = pan.current;
    if (!w || !m) return;
    // a pure move on its own layer: Chrome slides it without rebuilding the page's layers
    m.style.transform = `translate(${-c.x * c.zoom}px, ${-c.y * c.zoom}px)`;
    if (paintedZoom.current !== c.zoom) w.style.transform = `scale(${c.zoom})`;
    if (p) {
      const style = (p.dataset.grid ?? "dots") as GridStyle;
      const period = gridPeriod(style) * c.zoom;
      p.style.transform = `translate(${paperOffset(c.x, c.zoom, period)}px, ${paperOffset(c.y, c.zoom, period)}px)`;
      if (paintedZoom.current !== c.zoom) Object.assign(p.style, paperSizing(style, c.zoom));
    }
    if (paintedZoom.current !== c.zoom) w.style.setProperty("--cc-inv-zoom", String(1 / c.zoom));
    paintedZoom.current = c.zoom;
  }, []);
  const moveCamera = useCallback((fn: (c: Camera) => Camera) => {
    camRef.current = fn(camRef.current);
    if (!raf.current) raf.current = requestAnimationFrame(paint);
    if (!syncTimer.current) syncTimer.current = setTimeout(() => { syncTimer.current = null; setCamera(camRef.current); }, 120);
  }, [paint]);
  useEffect(() => { onFitRequest((r) => moveCamera(() => fitCamera(r, el.current?.clientWidth ?? 1200, el.current?.clientHeight ?? 800))); return () => onFitRequest(null); }, [moveCamera]);
  useEffect(() => () => { cancelAnimationFrame(raf.current); if (syncTimer.current) clearTimeout(syncTimer.current); }, []);

  // Switch tabs: take that tab's saved camera.
  useEffect(() => { const c = boardStore.getState().tabs[tabId]?.camera; if (c) { camRef.current = c; setCamera(c); } }, [tabId]);
  // A search result on this tab: show it and select it once the tab is open.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const f = takePendingFocus(tabId);
      if (!f) return;
      moveCamera(() => fitCamera(f.rect, el.current?.clientWidth ?? 1200, el.current?.clientHeight ?? 800));
      selStore.setState({ sel: { itemIds: [f.itemId], strokeRefs: [] }, panel: null });
    });
    return () => cancelAnimationFrame(id);
  }, [tabId, moveCamera]);

  // Save camera to the tab, debounced, not undoable; flushed when the canvas goes away.
  const saveCamera = useRef(() => {});
  saveCamera.current = () => {
    const t = boardStore.getState().tabs[tabId];
    const c = camRef.current;
    if (t && (t.camera.x !== c.x || t.camera.y !== c.y || t.camera.zoom !== c.zoom)) {
      apply([{ t: "putTab", tab: { ...t, camera: c } }], { undoable: false });
    }
  };
  useEffect(() => {
    const id = setTimeout(() => saveCamera.current(), 600);
    return () => clearTimeout(id);
  }, [camera, tabId]);
  useEffect(() => () => saveCamera.current(), []);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const router = useMemo(() => {
    const ctx = (): ToolContext => ({
      tabId, camera: camRef.current,
      toWorld: (e) => screenToWorld(camRef.current, e),
      setPreview: (n) => setPreview(n as ReactNode),
    });
    // the pen's side button (or eraser end) erases whatever tool is picked; fingers act as Select
    const current = (e: PointerLike) => toolHandler(toolFor(e.pointerType, r.erasing()));
    const r = createPointerRouter({
      onToolDown: (e) => {
        // a finger had switched the menu to Select: the pen goes back to its tool, unless it grabs the selection
        if (e.pointerType === "pen" && !r.erasing() && fingerSwitched() && !hitsSelection(tabId, screenToWorld(camRef.current, e), 8 / camRef.current.zoom)) penReturns();
        const res = current(e)?.down(ctx(), e);
        if (e.pointerType === "touch" && !fingersDraw() && res !== "pan") fingerPicked();
        return res;
      },
      onToolCancel: (e) => current(e)?.cancel?.(ctx(), e),
      onPenSeen: () => markPenSeen(),
      onToolMove: (e) => current(e)?.move(ctx(), e),
      onToolUp: (e) => current(e)?.up(ctx(), e),
      onPan: (dx, dy) => moveCamera((c) => ({ ...c, x: c.x - dx / c.zoom, y: c.y - dy / c.zoom })),
      onPinch: (center, f) => moveCamera((c) => zoomAt(c, center, f)),
      onTwoFingerTap: () => undo(),
      onPenDoubleTap: () => undo(),
    }, { touchDraws: () => true });
    return r;
  }, [tabId, moveCamera]);

  // Native listeners: pointer events with coalesced points, non-passive wheel.
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const rect = () => node.getBoundingClientRect();
    let rightStart: { x: number; y: number } | null = null;
    // an S Pen with its side button held arrives as a right-button mouse on Android
    const fix = createStylusFix({
      touchFirst: () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches,
      penSeen: () => toolStore.getState().penSeen,
    });
    // ...or, on Galaxy tablets, as pen movement with a button flag and no press at all
    const hover = createButtonHover();
    const menuTaps = createMenuTaps(() => undo());
    const pressed = new Set<number>();
    const route = (acts: HoverAction[]) => { for (const a of acts) router[a.phase](a.e); };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("[data-no-canvas]")) return;
      // We manage focus ourselves: end any open note edit, and stop the browser moving focus
      // (which would immediately close a note the text tool is about to open).
      const active = document.activeElement as HTMLElement | null;
      consumeTapEndedEdit();
      if (active && active !== document.body) {
        // a tap on the board closes whatever is being typed in: notes, labels, colour codes, tab names
        if (active.isContentEditable) markTapEndedEdit();
        active.blur();
      }
      // focus was in the text menu: the note is still open, so close it now
      if (editStore.getState().editingId) { markTapEndedEdit(); finishCurrentEdit(); }
      e.preventDefault();
      try { node.setPointerCapture(e.pointerId); } catch { /* pointer already gone: still route the event */ }
      rightStart = e.button === 2 ? { x: e.clientX, y: e.clientY } : null;
      const r = rect();
      if (e.pointerType === "pen") route(hover.end(toLike(e, r)));
      pressed.add(e.pointerId);
      router.down(fix(toLike(e, r), "down"));
    };
    const onMove = (e: PointerEvent) => {
      const r = rect();
      setPointerWorld(screenToWorld(camRef.current, { x: e.clientX - r.left, y: e.clientY - r.top }));
      const evs = typeof e.getCoalescedEvents === "function" && e.getCoalescedEvents().length > 1 ? e.getCoalescedEvents() : [e];
      // a pen moving with no press: hovering, or the side button held (see createButtonHover)
      if (e.pointerType === "pen" && !pressed.has(e.pointerId)) {
        if ((e.target as HTMLElement).closest("[data-no-canvas]")) { route(hover.end(toLike(e, r))); return; }
        for (const c of evs) route(hover.move(toLike(c, r)));
        return;
      }
      for (const c of evs) router.move(fix(toLike(c, r), "move"));
    };
    const onUp = (e: PointerEvent) => { pressed.delete(e.pointerId); router.up(fix(toLike(e, rect()), "up")); };
    const onCancel = (e: PointerEvent) => { pressed.delete(e.pointerId); router.cancel(fix(toLike(e, rect()), "up")); };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = rect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      const a = wheelAction(e);
      if ("pan" in a) moveCamera((c) => ({ ...c, x: c.x + a.pan.dx / c.zoom, y: c.y + a.pan.dy / c.zoom }));
      else moveCamera((c) => zoomAt(c, p, a.zoom));
    };
    node.addEventListener("pointerdown", onDown);
    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerup", onUp);
    node.addEventListener("pointercancel", onCancel);
    node.addEventListener("wheel", onWheel, { passive: false });
    const onLeave = (e: PointerEvent) => {
      setPointerWorld(null);
      if (e.pointerType === "pen") route(hover.end(toLike(e, rect())));
    };
    node.addEventListener("pointerleave", onLeave);
    // Right-click (or long-press on touch): select what's under the pointer, then show the menu.
    const onMenu = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("[data-no-canvas]")) return;
      e.preventDefault();
      // a tap with the S Pen's side button held (Galaxy tablets): two quick ones undo, never a menu
      if (hover.recent(e.timeStamp)) { menuTaps(e.timeStamp); return; }
      // a resting palm or a pen press-and-hold while writing must not open the menu
      if (router.busy() || router.recentlyErased(e.timeStamp)) return;
      // a right-button drag pans; only a right click without moving opens the menu
      if (rightStart && Math.hypot(e.clientX - rightStart.x, e.clientY - rightStart.y) > 4) { rightStart = null; return; }
      rightStart = null;
      const r = rect();
      const at = screenToWorld(camRef.current, { x: e.clientX - r.left, y: e.clientY - r.top });
      const hit = hitTest(tabId, at, 8 / camRef.current.zoom);
      const already = hitsSelection(tabId, at, 8 / camRef.current.zoom);
      if (hit && !already) { toolStore.setState({ tool: "select" }); selStore.setState({ sel: hit }); }
      if (!hit) selStore.setState({ sel: { itemIds: [], strokeRefs: [] } });
      openMenu({ kind: "canvas", x: e.clientX, y: e.clientY, tabId, at });
    };
    node.addEventListener("contextmenu", onMenu);
    return () => {
      node.removeEventListener("contextmenu", onMenu);
      node.removeEventListener("pointerleave", onLeave);
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerup", onUp);
      node.removeEventListener("pointercancel", onCancel);
      node.removeEventListener("wheel", onWheel);
    };
  }, [router]);

  // Keyboard: Space pans, Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo and redo.
  useEffect(() => {
    const typing = isTyping;
    const down = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (e.code === "Space" && !(e.target as HTMLElement)?.closest?.("button")) { router.setSpaceHeld(true); e.preventDefault(); }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") router.setSpaceHeld(false); };
    const blur = () => router.setSpaceHeld(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [router]);

  useEffect(() => { setViewCenter(screenToWorld(camera, { x: size.w / 2, y: size.h / 2 })); setViewRect(viewportWorldRect(camera, size.w, size.h)); }, [camera, size]);
  const clientToWorld = useCallback((cx: number, cy: number) => {
    const r = el.current!.getBoundingClientRect();
    return screenToWorld(camRef.current, { x: cx - r.left, y: cy - r.top });
  }, []);
  usePasteAndDrop(tabId, el, clientToWorld);

  const items: Item[] = useMemo(() => itemsForTab(tabId, { ...boardStore.getState(), items: itemsMap }), [itemsMap, tabId]);
  // Arrows follow their cards, so their stored box can be stale: always draw them (they are cheap).
  const order = useMemo(() => stackOrder(items), [items]);
  // One faint box under everything on the tab. Without it, when zoomed out, the browser won't merge
  // far-apart items into one layer, so each becomes its own layer and panning slows to a crawl.
  const backing = useMemo(() => boundsOf(items.filter((i) => i.kind !== "arrow"), 400), [items]);
  const [renderAllNow, setRenderAllNow] = useState(isRenderAll());
  useEffect(() => onRenderAll(() => setRenderAllNow(isRenderAll())), []);
  const view = viewportWorldRect(camera, size.w, size.h);
  // generous margin: React only re-culls every ~120 ms while the view moves
  const inView = new Set(renderAllNow ? items : visibleItems(items.filter((i) => i.kind !== "arrow"), view, Math.max(view.w, view.h) * 0.6));
  // named areas sit behind everything else
  const visible = items.filter((i) => i.kind === "arrow" || inView.has(i));
  const shown = [...visible.filter((i) => i.kind === "frame"), ...visible.filter((i) => i.kind !== "frame")];
  const live = camRef.current;
  const period = gridPeriod(gridStyle) * live.zoom;

  return (
    <div ref={el} className="cc-table" data-tool={activeTool}>
      <div ref={paper} className="cc-paper" data-grid={gridStyle} aria-hidden="true"
        style={{ ...paperSizing(gridStyle, live.zoom), transform: `translate(${paperOffset(live.x, live.zoom, period)}px, ${paperOffset(live.y, live.zoom, period)}px)` }} />
      <div ref={pan} className="cc-pan" style={{ transform: `translate(${-live.x * live.zoom}px, ${-live.y * live.zoom}px)` }}>
      <div ref={world} className="cc-world" style={{ transform: `scale(${live.zoom})`, ["--cc-inv-zoom" as string]: 1 / live.zoom }}>
        {backing && <div className="cc-backing" aria-hidden="true" style={{ left: backing.x, top: backing.y, width: backing.w, height: backing.h }} />}
        {shown.map((it) => <ItemView key={it.id} item={it} hand={hand} layer={order[it.id]} />)}
        {draft && draft.tabId === tabId && !itemsMap[draft.id] && <ItemView key={draft.id} item={draft} hand={hand} />}
        <LiveInk />
        <SelectionOverlay tabId={tabId} zoom={camera.zoom} />
        <SelectionBar zoom={camera.zoom} cameraX={camera.x} cameraY={camera.y} viewW={size.w} viewH={size.h} />
        {preview}
      </div>
      </div>
      {overlay}
    </div>
  );
}
