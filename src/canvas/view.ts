import type { Vec } from "@/model/types";

/** Where pasted or added things should land: the pointer if it is over the board, else the view centre. */
const view = { center: { x: 0, y: 0 } as Vec, pointer: null as Vec | null };

export const setViewCenter = (p: Vec) => { view.center = p; };
export const setPointerWorld = (p: Vec | null) => { view.pointer = p; };
export const placementPoint = (): Vec => view.pointer ?? view.center;
export const viewCenter = (): Vec => view.center;
