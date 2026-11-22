"use client";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Stroke } from "@/model/types";
import { newId } from "@/model/ids";
import { apply } from "@/store/boardStore";
import { registerTool, toolStore, type ToolHandler } from "@/canvas/tools";
import { commitStroke } from "./chunker";
import { strokePath } from "./render";
import { paint } from "@/ui/colors";
import { recognize } from "./recognize";

const live = createStore<{ stroke: Stroke | null }>(() => ({ stroke: null }));

const HOLD_MS = 550;
const HOLD_SLOP = 4; // screen px of wobble allowed while holding

/** Even spacing so crisp shapes render with sharp corners and straight sides. */
function densify(pts: [number, number][], step = 6): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, 0.5]);
  }
  const last = pts[pts.length - 1];
  out.push([last[0], last[1], 0.5]);
  return out;
}

function snap(s: Stroke): Stroke | null {
  const r = recognize(s.points);
  return r ? { ...s, points: densify(r.points), snapped: true } : null;
}

function straighten(s: Stroke): Stroke | null {
  if (s.points.length < 2) return null;
  const a = s.points[0], b = s.points[s.points.length - 1];
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8) return null;
  return { ...s, points: densify([[a[0], a[1]], [b[0], b[1]]]), snapped: true };
}

function makeHandler(highlighter: boolean): ToolHandler {
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let anchor = { x: 0, y: 0 };
  let snapped = false;
  const clearHold = () => { if (holdTimer) clearTimeout(holdTimer); holdTimer = undefined; };
  const armHold = () => {
    clearHold();
    holdTimer = setTimeout(() => {
      const cur = live.getState().stroke;
      // the pen snaps to a clean shape; the highlighter to a straight line (for highlighting text)
      const s = cur && (highlighter ? straighten(cur) : snap(cur));
      if (s) { snapped = true; live.setState({ stroke: s }); }
    }, HOLD_MS);
  };

  return {
    down(ctx, e) {
      const s = toolStore.getState();
      const p = ctx.toWorld(e);
      snapped = false;
      anchor = { x: e.x, y: e.y };
      live.setState({
        stroke: {
          id: newId(), highlighter,
          color: highlighter ? s.hlColor : s.penColor,
          size: highlighter ? s.hlSize : s.penSize,
          ...(highlighter ? { opacity: s.hlOpacity } : { nib: s.penNib }),
          points: [[p.x, p.y, e.pressure || 0.5]],
        },
      });
      armHold();
    },
    move(ctx, e) {
      const cur = live.getState().stroke;
      if (!cur || snapped) return;
      const p = ctx.toWorld(e);
      live.setState({ stroke: { ...cur, points: [...cur.points, [p.x, p.y, e.pressure || 0.5]] } });
      if (Math.hypot(e.x - anchor.x, e.y - anchor.y) > HOLD_SLOP) { anchor = { x: e.x, y: e.y }; armHold(); }
    },
    cancel() { clearHold(); live.setState({ stroke: null }); },
    up(ctx) {
      clearHold();
      let cur = live.getState().stroke;
      live.setState({ stroke: null });
      if (!cur) return;
      if (!snapped && !highlighter && toolStore.getState().autoShapes) cur = snap(cur) ?? cur;
      apply(commitStroke(ctx.tabId, cur, Date.now()));
    },
  };
}

registerTool("pen", makeHandler(false));
registerTool("highlighter", makeHandler(true));

/** The stroke being drawn right now, rendered in world space. */
export function LiveInk() {
  const s = useStore(live, (st) => st.stroke);
  if (!s) return null;
  return (
    // above every item while drawing (items use layer numbers 1…n), so ink over a picture shows as you draw
    <svg className={`pb-live ${s.highlighter ? "pb-hl" : ""}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", width: 1, height: 1, zIndex: 1_000_000 }}>
      <path d={strokePath(s, false)} style={{ fill: paint(s.color) }} fillOpacity={s.highlighter ? s.opacity ?? 0.45 : 1} />
    </svg>
  );
}
