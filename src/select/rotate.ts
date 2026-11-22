import type { Item, Vec } from "@/model/types";

export const rotatable = (it: Item | undefined) => !!it && it.kind !== "ink" && it.kind !== "arrow" && it.kind !== "frame";
const center = (it: Item): Vec => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 });

/** Angle in degrees (0 = handle straight up, clockwise positive), in -180..180. */
export function angleFromPointer(it: Item, p: Vec, snap: boolean): number {
  const c = center(it);
  let a = (Math.atan2(p.x - c.x, -(p.y - c.y)) * 180) / Math.PI;
  if (snap) a = Math.round(a / 15) * 15;
  return Math.round(a * 10) / 10;
}

/** World position of the rotate handle, `gap` above the item's top edge, turned with the item. */
export function rotateHandlePos(it: Item, gap: number): Vec {
  const c = center(it);
  const r = ((it.rot || 0) * Math.PI) / 180;
  const d = it.h / 2 + gap;
  return { x: c.x + Math.sin(r) * d, y: c.y - Math.cos(r) * d };
}
