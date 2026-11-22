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
