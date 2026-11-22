import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Camera, Nib, ShapeKind, TextFont, Vec } from "@/model/types";
import type { PointerLike } from "@/input/pointerRouter";

export type Tool = "select" | "pen" | "highlighter" | "eraser" | "text" | "sticky" | "shape" | "arrow" | "image";

export type ToolState = {
  tool: Tool;
  penColor: string;
  penSize: number;
  hlColor: string;
  hlSize: number;
  hlOpacity: number;
  stickyColor: string;
  stickyFont: "hand" | "type";
  shapeKind: ShapeKind | "area";
  shapeFill: string | null;
  shapeWidth: number;
  shapeDash: boolean;
  penNib: Nib;
  autoShapes: boolean;
  textFont: TextFont;
  textSize: number;
  textColor: string;
  /** auto: fingers draw until this device has used a pen */
  fingerDraw: "auto" | "on" | "off";
  penSeen: boolean;
};

function loadPref(k: string, d: string): string {
  try { return (typeof localStorage !== "undefined" && localStorage.getItem(k)) || d; } catch { return d; }
}
function savePref(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
export const setFingerDraw = (v: "auto" | "on" | "off") => { toolStore.setState({ fingerDraw: v }); savePref("pb-finger-draw", v); };
export const markPenSeen = () => { if (!toolStore.getState().penSeen) { toolStore.setState({ penSeen: true }); savePref("pb-pen-seen", "1"); } };
export const fingersDraw = () => { const s = toolStore.getState(); return s.fingerDraw === "on" || (s.fingerDraw === "auto" && !s.penSeen); };
/** Fingers use the current tool when they draw, and always in Select (to move things); otherwise they pan. */
export const fingersUseTool = () => fingersDraw() || toolStore.getState().tool === "select";

export const toolStore = createStore<ToolState>(() => ({
  tool: "pen", penColor: "auto", penSize: 4, hlColor: "#b9d3ef", hlSize: 18, hlOpacity: 0.45,
  stickyColor: "#cfe6d4", stickyFont: "hand", shapeKind: "rect", shapeFill: null, shapeWidth: 2, shapeDash: false,
  penNib: "pen", autoShapes: false, textFont: "sans", textSize: 15, textColor: "auto",
  fingerDraw: loadPref("pb-finger-draw", "auto") as "auto" | "on" | "off", penSeen: loadPref("pb-pen-seen", "") === "1",
}));
export const useToolStore = <T>(sel: (s: ToolState) => T): T => useStore(toolStore, sel);
export const setTool = (tool: Tool) => toolStore.setState({ tool });

export type ToolContext = {
  tabId: string;
  camera: Camera;
  /** world point for a pointer event */
  toWorld(e: PointerLike): Vec;
  /** live overlay (e.g. in-progress stroke) */
  setPreview(node: unknown): void;
};

export type ToolHandler = {
  /** return "pan" to let a finger pan instead (e.g. select on empty board) */
  down(ctx: ToolContext, e: PointerLike): void | "pan";
  /** the stroke turned into a two-finger pinch: drop any half-made result */
  cancel?(ctx: ToolContext, e: PointerLike): void;
  move(ctx: ToolContext, e: PointerLike): void;
  up(ctx: ToolContext, e: PointerLike): void;
};

const handlers = new Map<Tool, ToolHandler>();
export const registerTool = (tool: Tool, h: ToolHandler) => { handlers.set(tool, h); };
export const toolHandler = (tool: Tool) => handlers.get(tool);
