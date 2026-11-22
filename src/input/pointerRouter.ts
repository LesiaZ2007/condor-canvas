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
  /** Return "pan" to hand the pointer back as a pan (e.g. the select tool on empty board, by finger). */
  onToolDown(e: PointerLike): void | "pan";
  onToolMove(e: PointerLike): void;
  onToolUp(e: PointerLike): void;
  /** A finger stroke was abandoned because a second finger arrived (it becomes a pinch). */
  onToolCancel?(e: PointerLike): void;
  onPan(dx: number, dy: number): void;
  onPinch(center: Vec, factor: number): void;
  onTwoFingerTap(): void;
  /** First pen on this device: from then on fingers pan and the pen draws. */
  onPenSeen?(): void;
  /** Two quick taps with the pen's side button held (undo, as in Samsung Notes). */
  onPenDoubleTap?(): void;
};

export type RouterOptions = {
  /** Whether one finger uses the active tool (phones, or tablets that have never used a pen). */
  touchDraws?: () => boolean;
};

const TAP_MS = 250;
const TAP_SLOP = 10;

type Touch = { x: number; y: number; sx: number; sy: number };

/**
 * Pen → tool. Mouse → tool, or pan with middle/right button or Space.
 * Touch: if fingers draw (no pen device), one finger → tool and two → pan/pinch;
 * otherwise one finger pans and two pinch. Touch is ignored while a pen is down (palm rejection).
 */
/** Pen touching down with its side (barrel) button held, or its eraser end: erase for that stroke, as in Samsung Notes. */
export const isPenEraser = (e: PointerLike) => e.pointerType === "pen" && ((e.buttons & 2) !== 0 || (e.buttons & 32) !== 0);

/**
 * Chrome on Android sends a stylus with its side button held as a right-button *mouse*
 * (its stylus text-selection gesture). On a touch-first device that has used a pen, or right
 * after pen activity, treat such a press as the pen with its button held — for the whole
 * press, so the up event releases the pen too.
 */
export function createStylusFix(opts: { touchFirst: () => boolean; penSeen: () => boolean }) {
  let lastPenAt = -Infinity;
  const ids = new Set<number>();
  return (e: PointerLike, phase: "down" | "move" | "up"): PointerLike => {
    if (e.pointerType === "pen") { lastPenAt = e.timeStamp; return e; }
    if (e.pointerType !== "mouse") return e;
    if (phase === "down" && (e.buttons & 2) !== 0 &&
      (e.timeStamp - lastPenAt < 2000 || (opts.touchFirst() && opts.penSeen()))) ids.add(e.pointerId);
    if (!ids.has(e.pointerId)) return e;
    if (phase === "up") ids.delete(e.pointerId);
    lastPenAt = e.timeStamp;
    return { ...e, pointerType: "pen", buttons: phase === "up" ? 0 : e.buttons | 2 };
  };
}

export type HoverAction = { phase: "down" | "move" | "up" | "cancel"; e: PointerLike };

/**
 * On Galaxy tablets (Chrome on Android, measured with /pen-check) holding the S Pen's side button
 * sends no pointerdown at all: only pen pointermoves with a button flag and no pressure, the same
 * touching the glass or hovering just above it. So while the button is held the pen erases where
 * it moves; a button press without moving erases nothing.
 */
export function createButtonHover() {
  let active: { sx: number; sy: number; moved: boolean } | null = null;
  let lastAt = -Infinity;
  const asEraser = (e: PointerLike, buttons: number): PointerLike => ({ ...e, pointerType: "pen", buttons });
  /** The pen left the board or the gesture ended: finish it (a press that never moved is dropped). */
  const end = (e: PointerLike): HoverAction[] => {
    if (!active) return [];
    const moved = active.moved;
    active = null;
    lastAt = e.timeStamp;
    return [{ phase: moved ? "up" : "cancel", e: asEraser(e, 0) }];
  };
  /** A pen move that isn't part of a real press. */
  const move = (e: PointerLike): HoverAction[] => {
    if (e.pointerType !== "pen") return [];
    if (e.buttons === 0) return end(e);
    lastAt = e.timeStamp;
    if (!active) { active = { sx: e.x, sy: e.y, moved: false }; return [{ phase: "down", e: asEraser(e, 2) }]; }
    if (Math.hypot(e.x - active.sx, e.y - active.sy) > TAP_SLOP) active.moved = true;
    return [{ phase: "move", e: asEraser(e, 2) }];
  };
  /** The button is held, or just was: a context menu now comes from the pen, not a long press. */
  const recent = (now: number) => active !== null || now - lastAt < 1000;
  return { move, end, recent };
}

/** Taps with the side button held arrive only as context menus there: two quick ones undo. */
export function createMenuTaps(onDouble: () => void) {
  let last = -Infinity;
  return (now: number) => {
    if (now - last <= 500) { last = -Infinity; onDouble(); } else last = now;
  };
}

export function createPointerRouter(h: RouterHandlers, opts: RouterOptions = {}) {
  const touchDraws = opts.touchDraws ?? (() => false);
  let toolPointer: number | null = null;
  let toolIsTouch = false;
  let penDown = false;
  let penSeen = false;
  const panPointers = new Map<number, Vec>();
  const touches = new Map<number, Touch>();
  let spaceHeld = false;
  let tapCandidate = false;
  let tapStart = 0;
  let panned = false;
  let lastToolUp = -Infinity;
  let erasing = false;
  let lastEraseUp = -Infinity;
  /** A side-button press that hasn't moved yet: it may still be a tap rather than an erase. */
  let pendingErase: PointerLike | null = null;
  let lastEraseTap = -Infinity;

  const dist = (a: Touch, b: Touch) => Math.hypot(a.x - b.x, a.y - b.y);
  const center = (a: Touch, b: Touch) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  function down(e: PointerLike) {
    if (e.pointerType === "touch") {
      if (penDown) return;
      // One finger with the tool, when fingers draw.
      if (touchDraws() && toolPointer === null && touches.size === 0) {
        touches.set(e.pointerId, { x: e.x, y: e.y, sx: e.x, sy: e.y });
        tapStart = e.timeStamp; panned = false; tapCandidate = false;
        if (h.onToolDown(e) === "pan") return; // the tool declined: this finger pans
        toolPointer = e.pointerId; toolIsTouch = true;
        return;
      }
      // A second finger while a finger is using the tool: drop the stroke, pinch instead.
      if (toolIsTouch && toolPointer !== null) {
        const first = touches.get(toolPointer);
        h.onToolCancel?.(e);
        toolPointer = null; toolIsTouch = false;
        const still = first ? Math.hypot(first.x - first.sx, first.y - first.sy) <= TAP_SLOP : false;
        touches.set(e.pointerId, { x: e.x, y: e.y, sx: e.x, sy: e.y });
        tapCandidate = still && e.timeStamp - tapStart <= TAP_MS;
        return;
      }
      touches.set(e.pointerId, { x: e.x, y: e.y, sx: e.x, sy: e.y });
      if (touches.size === 1) { tapStart = e.timeStamp; panned = false; }
      tapCandidate = touches.size === 2 && !panned;
      return;
    }
    if (e.pointerType === "mouse" && (spaceHeld || (e.buttons & 4) !== 0 || (e.buttons & 2) !== 0)) {
      panPointers.set(e.pointerId, { x: e.x, y: e.y });
      return;
    }
    if (e.pointerType === "pen") {
      if (!penSeen) { penSeen = true; h.onPenSeen?.(); }
      if (toolIsTouch && toolPointer !== null) { h.onToolCancel?.(e); toolPointer = null; toolIsTouch = false; }
      penDown = true; touches.clear(); tapCandidate = false;
    }
    if (toolPointer !== null) return;
    toolPointer = e.pointerId;
    toolIsTouch = false;
    erasing = isPenEraser(e);
    if (erasing) { pendingErase = e; return; }
    if (h.onToolDown(e) === "pan") { toolPointer = null; panPointers.set(e.pointerId, { x: e.x, y: e.y }); }
  }

  function move(e: PointerLike) {
    if (e.pointerType === "touch") {
      const t = touches.get(e.pointerId);
      if (!t || penDown) return;
      if (toolIsTouch && e.pointerId === toolPointer) {
        t.x = e.x; t.y = e.y;
        h.onToolMove(e);
        return;
      }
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
    if (e.pointerId !== toolPointer) return;
    if (pendingErase) {
      if (Math.hypot(e.x - pendingErase.x, e.y - pendingErase.y) <= TAP_SLOP) return;
      h.onToolDown(pendingErase);
      pendingErase = null;
    }
    h.onToolMove(e);
  }

  function up(e: PointerLike) {
    if (e.pointerType === "touch") {
      if (toolIsTouch && e.pointerId === toolPointer) {
        touches.delete(e.pointerId);
        toolPointer = null; toolIsTouch = false;
        lastToolUp = Date.now();
        h.onToolUp(e);
        return;
      }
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
      const pending = pendingErase;
      pendingErase = null;
      if (pending && e.timeStamp - pending.timeStamp <= TAP_MS) {
        // a quick tap with the side button held: two in a row undo; a tap erases nothing
        if (e.timeStamp - lastEraseTap <= 500) { lastEraseTap = -Infinity; h.onPenDoubleTap?.(); }
        else lastEraseTap = e.timeStamp;
      } else {
        if (pending) h.onToolDown(pending); // a long press in place: erase what's under the pen
        h.onToolUp(e);
      }
      if (erasing) lastEraseUp = e.timeStamp;
      erasing = false;
    }
  }

  function cancel(e: PointerLike) {
    touches.delete(e.pointerId);
    panPointers.delete(e.pointerId);
    if (e.pointerId === toolPointer) {
      toolPointer = null;
      toolIsTouch = false;
      penDown = false;
      if (!pendingErase) h.onToolUp(e);
      pendingErase = null;
      erasing = false;
    }
  }

  /** Drawing/tool use in progress, or just ended: long-press menus should not open then. */
  const busy = () => toolPointer !== null || Date.now() - lastToolUp < 300;

  /** The current stroke is a side-button / eraser-end stroke. */
  const isErasing = () => erasing;
  /** Windows turns a barrel-button press into a right-click just after; don't open the menu for it. */
  const recentlyErased = (now: number) => now - lastEraseUp < 1000;

  return { down, move, up, cancel, busy, erasing: isErasing, recentlyErased, setSpaceHeld: (v: boolean) => { spaceHeld = v; } };
}
