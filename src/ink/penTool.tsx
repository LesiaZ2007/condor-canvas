"use client";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Stroke } from "@/model/types";
import { newId } from "@/model/ids";
import { apply } from "@/store/boardStore";
import { registerTool, toolStore, type ToolHandler } from "@/canvas/tools";
import { commitStroke } from "./chunker";
import { strokePath } from "./render";

const live = createStore<{ stroke: Stroke | null }>(() => ({ stroke: null }));

function makeHandler(highlighter: boolean): ToolHandler {
  return {
    down(ctx, e) {
      const s = toolStore.getState();
      const p = ctx.toWorld(e);
      live.setState({
        stroke: {
          id: newId(), highlighter,
          color: highlighter ? s.hlColor : s.penColor,
          size: highlighter ? s.hlSize : s.penSize,
          ...(highlighter ? { opacity: s.hlOpacity } : {}),
          points: [[p.x, p.y, e.pressure || 0.5]],
        },
      });
    },
    move(ctx, e) {
      const cur = live.getState().stroke;
      if (!cur) return;
      const p = ctx.toWorld(e);
      live.setState({ stroke: { ...cur, points: [...cur.points, [p.x, p.y, e.pressure || 0.5]] } });
    },
    up(ctx) {
      const cur = live.getState().stroke;
      live.setState({ stroke: null });
      if (!cur) return;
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
    <svg className={`pb-live ${s.highlighter ? "pb-hl" : ""}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", width: 1, height: 1 }}>
      <path d={strokePath(s, false)} fill={s.color} fillOpacity={s.highlighter ? s.opacity ?? 0.45 : 1} />
    </svg>
  );
}
