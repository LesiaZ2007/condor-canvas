import type { Item, Stroke } from "@/model/types";
import { strokePath } from "./render";

const cache = new WeakMap<Stroke, string>();

export function pathOf(s: Stroke): string {
  let d = cache.get(s);
  if (!d) { d = strokePath(s); cache.set(s, d); }
  return d;
}

/** Works out stroke outlines in idle time so ink coming into view doesn't stall panning. */
export function warmPaths(items: Item[]): void {
  const strokes = items.flatMap((i) => (i.kind === "ink" ? i.strokes : []));
  let i = 0;
  const idle: (cb: (d: { timeRemaining(): number }) => void) => void =
    typeof requestIdleCallback === "function" ? (cb) => requestIdleCallback(cb) : (cb) => setTimeout(() => cb({ timeRemaining: () => 8 }), 16);
  const step = (d: { timeRemaining(): number }) => {
    while (i < strokes.length && d.timeRemaining() > 2) pathOf(strokes[i++]);
    if (i < strokes.length) idle(step);
  };
  if (strokes.length) idle(step);
}
