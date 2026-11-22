import type { Item } from "@/model/types";
import type { Op } from "@/store/boardStore";

export type LayerMove = "front" | "back" | "forward" | "backward";

/** Restacks the selected items within their tab; emits puts only for items whose layer changed. */
export function reorderLayers(ids: string[], items: Record<string, Item>, move: LayerMove): Op[] {
  const first = items[ids[0]];
  if (!first) return [];
  const sel = new Set(ids);
  const stack = Object.values(items).filter((i) => i.tabId === first.tabId).sort((a, b) => a.z - b.z);
  let next: Item[];
  if (move === "front") next = [...stack.filter((i) => !sel.has(i.id)), ...stack.filter((i) => sel.has(i.id))];
  else if (move === "back") next = [...stack.filter((i) => sel.has(i.id)), ...stack.filter((i) => !sel.has(i.id))];
  else {
    next = [...stack];
    const up = move === "forward";
    const idxs = next.map((_, i) => i).filter((i) => sel.has(next[i].id));
    for (const i of up ? idxs.reverse() : idxs) {
      const j = up ? i + 1 : i - 1;
      if (j < 0 || j >= next.length || sel.has(next[j].id)) continue;
      [next[i], next[j]] = [next[j], next[i]];
    }
  }
  if (next.every((it, i) => it === stack[i])) return [];
  const zs = stack.map((i) => i.z);
  return next.flatMap((it, i): Op[] => (it.z === zs[i] ? [] : [{ t: "put", item: { ...it, z: zs[i] } }]));
}
