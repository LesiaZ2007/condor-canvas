import type { Vec } from "@/model/types";

export type PointerLike = {
  pointerId: number;
  pointerType: "pen" | "touch" | "mouse";
  x: number;
  y: number;
  pressure: number;
  buttons: number;
  timeStamp: number;
};

export type RouterHandlers = {
  onToolDown(e: PointerLike): void;
  onToolMove(e: PointerLike): void;
  onToolUp(e: PointerLike): void;
  onPan(dx: number, dy: number): void;
  onPinch(center: Vec, factor: number): void;
  onTwoFingerTap(): void;
};

const TAP_MS = 250;
const TAP_SLOP = 10;

type Touch = { x: number; y: number; sx: number; sy: number };

/**
 * Pen → tool. Touch → pan (1 finger) / pinch (2). Mouse → tool, or pan with middle button or Space.
 * Touch is ignored entirely while a pen is down (palm rejection).
 */
export function createPointerRouter(h: RouterHandlers) {
  let toolPointer: number | null = null;
  let penDown = false;
  const panPointers = new Map<number, Vec>();
  const touches = new Map<number, Touch>();
  let spaceHeld = false;
  let tapCandidate = false;
  let tapStart = 0;
  let panned = false;
  let lastToolUp = -Infinity;

  const dist = (a: Touch, b: Touch) => Math.hypot(a.x - b.x, a.y - b.y);
  const center = (a: Touch, b: Touch) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  function down(e: PointerLike) {
    if (e.pointerType === "touch") {
      if (penDown) return;
      touches.set(e.pointerId, { x: e.x, y: e.y, sx: e.x, sy: e.y });
      if (touches.size === 1) { tapStart = e.timeStamp; panned = false; }
      tapCandidate = touches.size === 2 && !panned;
      return;
    }
    if (e.pointerType === "mouse" && (spaceHeld || (e.buttons & 4) !== 0 || (e.buttons & 2) !== 0)) {
      panPointers.set(e.pointerId, { x: e.x, y: e.y });
      return;
    }
    if (toolPointer !== null) return;
    if (e.pointerType === "pen") { penDown = true; touches.clear(); tapCandidate = false; }
    toolPointer = e.pointerId;
    h.onToolDown(e);
  }

  function move(e: PointerLike) {
    if (e.pointerType === "touch") {
      const t = touches.get(e.pointerId);
      if (!t || penDown) return;
      if (touches.size === 1) {
        h.onPan(e.x - t.x, e.y - t.y);
        t.x = e.x; t.y = e.y;
        if (Math.hypot(e.x - t.sx, e.y - t.sy) > TAP_SLOP) { tapCandidate = false; panned = true; }
        return;
      }
      const [a, b] = [...touches.values()];
      const before = dist(a, b);
      const c0 = center(a, b);
      t.x = e.x; t.y = e.y;
      const after = dist(a, b);
      const c1 = center(a, b);
      if (Math.hypot(e.x - t.sx, e.y - t.sy) > TAP_SLOP) tapCandidate = false;
      if (!tapCandidate) {
        if (c1.x !== c0.x || c1.y !== c0.y) h.onPan(c1.x - c0.x, c1.y - c0.y);
        if (before > 0 && after !== before) h.onPinch(c1, after / before);
      }
      return;
    }
    const p = panPointers.get(e.pointerId);
    if (p) { h.onPan(e.x - p.x, e.y - p.y); p.x = e.x; p.y = e.y; return; }
    if (e.pointerId === toolPointer) h.onToolMove(e);
  }

  function up(e: PointerLike) {
    if (e.pointerType === "touch") {
      if (!touches.has(e.pointerId)) return;
      touches.delete(e.pointerId);
      if (touches.size === 0) {
        if (tapCandidate && e.timeStamp - tapStart <= TAP_MS) h.onTwoFingerTap();
        tapCandidate = false;
      }
      return;
    }
    if (panPointers.delete(e.pointerId)) return;
    if (e.pointerId === toolPointer) {
      toolPointer = null;
      if (e.pointerType === "pen") penDown = false;
      lastToolUp = Date.now();
      h.onToolUp(e);
    }
  }

  function cancel(e: PointerLike) {
    touches.delete(e.pointerId);
    panPointers.delete(e.pointerId);
    if (e.pointerId === toolPointer) {
      toolPointer = null;
      penDown = false;
      h.onToolUp(e);
    }
  }

  /** Drawing/tool use in progress, or just ended: long-press menus should not open then. */
  const busy = () => toolPointer !== null || Date.now() - lastToolUp < 300;

  return { down, move, up, cancel, busy, setSpaceHeld: (v: boolean) => { spaceHeld = v; } };
}
