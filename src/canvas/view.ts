import type { Rect, Vec } from "@/model/types";

/** Where pasted or added things should land: the pointer if it is over the board, else the view centre. */
const view = { center: { x: 0, y: 0 } as Vec, pointer: null as Vec | null };

export const setViewCenter = (p: Vec) => { view.center = p; };
export const setPointerWorld = (p: Vec | null) => { view.pointer = p; };
export const placementPoint = (): Vec => view.pointer ?? view.center;
export const viewCenter = (): Vec => view.center;

/** Ask the canvas to show a rect (e.g. jump to a named area). */
let fitListener: ((r: Rect) => void) | null = null;
export const onFitRequest = (fn: ((r: Rect) => void) | null) => { fitListener = fn; };
export const requestFit = (r: Rect) => fitListener?.(r);

/** Export needs everything on the tab drawn, not just what is on screen. */
let renderAll = false;
const renderAllListeners = new Set<() => void>();
export const isRenderAll = () => renderAll;
export const setRenderAll = (v: boolean) => { renderAll = v; renderAllListeners.forEach((f) => f()); };
export const onRenderAll = (f: () => void) => { renderAllListeners.add(f); return () => { renderAllListeners.delete(f); }; };

/** The visible part of the board, in board coordinates (for "export current view"). */
let viewRect: Rect = { x: 0, y: 0, w: 1200, h: 800 };
export const setViewRect = (r: Rect) => { viewRect = r; };
export const currentViewRect = (): Rect => viewRect;

/** A jump waiting for a tab to open (search results on other tabs or boards). */
let pendingFocus: { tabId: string; rect: Rect; itemId: string } | null = null;
export const setPendingFocus = (f: typeof pendingFocus) => { pendingFocus = f; };
export const takePendingFocus = (tabId: string) => { const f = pendingFocus?.tabId === tabId ? pendingFocus : null; if (f) pendingFocus = null; return f; };
