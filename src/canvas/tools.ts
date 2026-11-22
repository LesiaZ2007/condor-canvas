// settings saved under the old app name are carried over before any are read
import "@/persist/rename";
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
export const setFingerDraw = (v: "auto" | "on" | "off") => { toolStore.setState({ fingerDraw: v }); savePref("cc-finger-draw", v); };
export const markPenSeen = () => { if (!toolStore.getState().penSeen) { toolStore.setState({ penSeen: true }); savePref("cc-pen-seen", "1"); } };
export const fingersDraw = () => { const s = toolStore.getState(); return s.fingerDraw === "on" || (s.fingerDraw === "auto" && !s.penSeen); };
/**
 * Which tool a pointer uses: the pen's side button erases; fingers act as Select (moving and
 * picking things, panning on empty board) unless fingers draw on this device (no pen used yet).
 */
export const toolFor = (kind: PointerLike["pointerType"], erasing: boolean): Tool => {
  if (erasing) return "eraser";
  if (kind === "touch" && !fingersDraw()) return "select";
  return toolStore.getState().tool;
};

/** The tool the menu showed before a finger picked something and switched it to Select. */
let fingerFrom: Tool | null = null;
/** A finger picked something: show Select (its options bar), remembering the tool the pen was using. */
export const fingerPicked = () => {
  const t = toolStore.getState().tool;
  if (t === "select") return;
  fingerFrom = t;
  toolStore.setState({ tool: "select" });
};
/** The pen touched down away from the selection: go back to the tool it was using. */
export const penReturns = () => {
  const back = fingerFrom;
  fingerFrom = null;
  if (back && toolStore.getState().tool === "select") toolStore.setState({ tool: back });
};
/** A finger switched the menu to Select and the pen hasn't been back yet. */
export const fingerSwitched = () => fingerFrom !== null && toolStore.getState().tool === "select";

export const toolStore = createStore<ToolState>(() => ({
  tool: "pen", penColor: "auto", penSize: 4, hlColor: "#b9d3ef", hlSize: 18, hlOpacity: 0.45,
  stickyColor: "#cfe6d4", stickyFont: "hand", shapeKind: "rect", shapeFill: null, shapeWidth: 2, shapeDash: false,
  penNib: "pen", autoShapes: false, textFont: "sans", textSize: 15, textColor: "auto",
  fingerDraw: loadPref("cc-finger-draw", "auto") as "auto" | "on" | "off", penSeen: loadPref("cc-pen-seen", "") === "1",
}));
export const useToolStore = <T>(sel: (s: ToolState) => T): T => useStore(toolStore, sel);
export const setTool = (tool: Tool) => { fingerFrom = null; toolStore.setState({ tool }); };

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
