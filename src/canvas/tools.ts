import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Camera, Vec } from "@/model/types";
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
  shapeKind: "rect" | "ellipse" | "line";
};

export const toolStore = createStore<ToolState>(() => ({
  tool: "pen", penColor: "#24407a", penSize: 4, hlColor: "#f4b49c", hlSize: 18, hlOpacity: 0.45,
  stickyColor: "#f4cdbd", stickyFont: "hand", shapeKind: "rect",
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
  down(ctx: ToolContext, e: PointerLike): void;
  move(ctx: ToolContext, e: PointerLike): void;
  up(ctx: ToolContext, e: PointerLike): void;
};

const handlers = new Map<Tool, ToolHandler>();
export const registerTool = (tool: Tool, h: ToolHandler) => { handlers.set(tool, h); };
export const toolHandler = (tool: Tool) => handlers.get(tool);
