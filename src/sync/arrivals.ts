import { createStore } from "zustand/vanilla";
import type { Tab } from "@/model/types";
import type { Op } from "@/store/boardStore";

/** How long something from the other device stays marked. */
export const ARRIVAL_MS = 8000;

/** When items (and the boards they're on) last arrived from another device. */
export const arrivalStore = createStore<{ items: Record<string, number>; boards: Record<string, number> }>(() => ({ items: {}, boards: {} }));

export function markArrivals(ops: Op[], tabs: Record<string, Tab>, now: number): void {
  const items: Record<string, number> = {}, boards: Record<string, number> = {};
  for (const op of ops) {
    if (op.t === "put") {
      items[op.item.id] = now;
      const b = tabs[op.item.tabId]?.boardId;
      if (b) boards[b] = now;
    } else if (op.t === "putTab") boards[op.tab.boardId] = now;
    else if (op.t === "putBoard") boards[op.board.id] = now;
  }
  if (!Object.keys(items).length && !Object.keys(boards).length) return;
  arrivalStore.setState((s) => ({ items: { ...s.items, ...items }, boards: { ...s.boards, ...boards } }));
}

export const arrived = (id: string, now: number) => {
  const at = arrivalStore.getState().items[id];
  return at !== undefined && now - at < ARRIVAL_MS;
};
export const boardArrivedAt = (boardId: string): number | undefined => arrivalStore.getState().boards[boardId];
