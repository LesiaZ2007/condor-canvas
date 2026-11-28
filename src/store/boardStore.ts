import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Board, Item, Tab } from "@/model/types";
import { newId } from "@/model/ids";
import { History } from "./history";

export type Op =
  | { t: "put"; item: Item }
  | { t: "del"; id: string }
  | { t: "putTab"; tab: Tab }
  | { t: "delTab"; id: string }
  | { t: "putBoard"; board: Board }
  | { t: "delBoard"; id: string };

export type BoardState = {
  boards: Record<string, Board>;
  tabs: Record<string, Tab>;
  items: Record<string, Item>;
  activeTabId: string | null;
};

const empty = (): BoardState => ({ boards: {}, tabs: {}, items: {}, activeTabId: null });

export const boardStore = createStore<BoardState>(() => empty());
export const useBoardStore = <T>(sel: (s: BoardState) => T): T => useStore(boardStore, sel);

const history = new History<Op>();
/** Whether undo/redo are possible right now (for the on-screen buttons). */
export const historyState = createStore<{ canUndo: boolean; canRedo: boolean }>(() => ({ canUndo: false, canRedo: false }));
const syncHistory = () => {
  const next = { canUndo: history.canUndo(), canRedo: history.canRedo() };
  const cur = historyState.getState();
  if (cur.canUndo !== next.canUndo || cur.canRedo !== next.canRedo) historyState.setState(next);
};
const listeners = new Set<(ops: Op[]) => void>();

export function subscribeOps(fn: (ops: Op[]) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function inverseOf(op: Op, s: BoardState): Op {
  switch (op.t) {
    case "put": {
      const prev = s.items[op.item.id];
      return prev ? { t: "put", item: prev } : { t: "del", id: op.item.id };
    }
    case "del": {
      const prev = s.items[op.id];
      return prev ? { t: "put", item: prev } : { t: "del", id: op.id };
    }
    case "putTab": {
      const prev = s.tabs[op.tab.id];
      return prev ? { t: "putTab", tab: prev } : { t: "delTab", id: op.tab.id };
    }
    case "delTab": {
      const prev = s.tabs[op.id];
      return prev ? { t: "putTab", tab: prev } : { t: "delTab", id: op.id };
    }
    case "putBoard": {
      const prev = s.boards[op.board.id];
      return prev ? { t: "putBoard", board: prev } : { t: "delBoard", id: op.board.id };
    }
    case "delBoard": {
      const prev = s.boards[op.id];
      return prev ? { t: "putBoard", board: prev } : { t: "delBoard", id: op.id };
    }
  }
}

function reduce(s: BoardState, op: Op): BoardState {
  switch (op.t) {
    case "put": return { ...s, items: { ...s.items, [op.item.id]: op.item } };
    case "del": { const items = { ...s.items }; delete items[op.id]; return { ...s, items }; }
    case "putTab": return { ...s, tabs: { ...s.tabs, [op.tab.id]: op.tab } };
    case "delTab": { const tabs = { ...s.tabs }; delete tabs[op.id]; return { ...s, tabs }; }
    case "putBoard": return { ...s, boards: { ...s.boards, [op.board.id]: op.board } };
    case "delBoard": { const boards = { ...s.boards }; delete boards[op.id]; return { ...s, boards }; }
  }
}

/** First remaining tab of the board the (now missing) active tab belonged to. */
function fallbackTab(s: BoardState, boardId: string | undefined): string | null {
  const b = boardId ? s.boards[boardId] : undefined;
  return b?.tabOrder.find((t) => s.tabs[t]) ?? null;
}

/** Applies ops without touching history; returns the inverse ops in application order. */
function applyRaw(ops: Op[]): Op[] {
  let s = boardStore.getState();
  const activeBoard = s.activeTabId ? s.tabs[s.activeTabId]?.boardId : undefined;
  const inv: Op[] = [];
  for (const op of ops) {
    inv.unshift(inverseOf(op, s));
    s = reduce(s, op);
  }
  if (s.activeTabId && !s.tabs[s.activeTabId]) s = { ...s, activeTabId: fallbackTab(s, activeBoard) };
  boardStore.setState(s, true);
  for (const fn of listeners) fn(ops);
  return inv;
}

function stamp(op: Op, now: number): Op {
  if (op.t === "put") return { ...op, item: { ...op.item, updatedAt: now } };
  if (op.t === "putBoard") return { ...op, board: { ...op.board, updatedAt: now } };
  return op;
}

export function apply(ops: Op[], opts: { undoable?: boolean; mergeKey?: string } = {}): void {
  if (ops.length === 0) return;
  const now = Date.now();
  const stamped = ops.map((o) => stamp(o, now));
  const inv = applyRaw(stamped);
  if (opts.undoable !== false) { history.record(stamped, inv, opts.mergeKey); mark++; syncHistory(); }
}

let mark = 0;
/** Changes whenever an undoable change is recorded — lets "Undo" buttons check nothing happened since. */
export const historyMark = () => mark;

/** Close the current merge group (e.g. at pointer up). */
export function sealHistory(): void { history.seal(); }

/** The tab an undo/redo step touches, so the change never happens out of sight. */
function tabOf(ops: Op[], s: BoardState): string | null {
  for (const op of ops) {
    if (op.t === "put") return op.item.tabId;
    if (op.t === "del" && s.items[op.id]) return s.items[op.id].tabId;
  }
  return null;
}
function showTabOf(ops: Op[], before: BoardState) {
  const t = tabOf(ops, before) ?? tabOf(ops, boardStore.getState());
  const s = boardStore.getState();
  if (t && s.tabs[t] && s.activeTabId && s.activeTabId !== t) setActiveTab(t);
}

export function undo(): void {
  const step = history.popUndo();
  if (!step) return;
  const before = boardStore.getState();
  applyRaw(step.inv);
  showTabOf(step.inv, before);
  mark++;
  syncHistory();
}

export function redo(): void {
  const step = history.popRedo();
  if (!step) return;
  const before = boardStore.getState();
  applyRaw(step.fwd);
  showTabOf(step.fwd, before);
  mark++;
  syncHistory();
}

export const canUndo = () => history.canUndo();
export const canRedo = () => history.canRedo();

export function resetStore(state: BoardState = empty()): void {
  boardStore.setState(state, true);
  history.clear();
  syncHistory();
}

/** Loads persisted data without emitting ops or history. */
export function hydrate(partial: Partial<BoardState>): void {
  boardStore.setState({ ...boardStore.getState(), ...partial }, true);
}

/** The tab a board's page should show: the current tab if it's on that board, else the board's first tab. */
export function tabToShow(s: BoardState, boardId: string): string | null {
  const b = s.boards[boardId];
  if (!b) return null;
  if (s.activeTabId && b.tabOrder.includes(s.activeTabId)) return s.activeTabId;
  return b.tabOrder.find((t) => s.tabs[t]) ?? b.tabOrder[0] ?? null;
}

export function setActiveTab(id: string | null): void {
  boardStore.setState({ activeTabId: id });
}

const defaultCamera = () => ({ x: -200, y: -120, zoom: 1 });

export function createBoard(name: string): Board {
  const now = Date.now();
  const tab: Tab = { id: newId(), boardId: "", name: "Main", camera: defaultCamera() };
  const board: Board = { id: newId(), name, themeId: "studio", tabOrder: [tab.id], createdAt: now, updatedAt: now };
  tab.boardId = board.id;
  apply([{ t: "putBoard", board }, { t: "putTab", tab }], { undoable: false });
  return boardStore.getState().boards[board.id];
}

export function addTab(boardId: string, name: string): Tab {
  const board = boardStore.getState().boards[boardId];
  const tab: Tab = { id: newId(), boardId, name, camera: defaultCamera() };
  apply([{ t: "putTab", tab }, { t: "putBoard", board: { ...board, tabOrder: [...board.tabOrder, tab.id] } }]);
  return tab;
}

export function renameTab(id: string, name: string): void {
  const tab = boardStore.getState().tabs[id];
  if (!tab || !name.trim() || tab.name === name.trim()) return;
  apply([{ t: "putTab", tab: { ...tab, name: name.trim() } }]);
}

export function renameBoard(id: string, name: string): void {
  const board = boardStore.getState().boards[id];
  if (!board || !name.trim() || board.name === name.trim()) return;
  apply([{ t: "putBoard", board: { ...board, name: name.trim() } }]);
}

export function reorderTabs(boardId: string, order: string[]): void {
  const board = boardStore.getState().boards[boardId];
  apply([{ t: "putBoard", board: { ...board, tabOrder: order } }]);
}

export function deleteTab(id: string): boolean {
  const s = boardStore.getState();
  const tab = s.tabs[id];
  if (!tab) return false;
  const board = s.boards[tab.boardId];
  if (board.tabOrder.length <= 1) return false;
  const itemOps: Op[] = Object.values(s.items).filter((i) => i.tabId === id).map((i) => ({ t: "del", id: i.id }));
  apply([
    ...itemOps,
    { t: "putBoard", board: { ...board, tabOrder: board.tabOrder.filter((t) => t !== id) } },
    { t: "delTab", id },
  ]);
  if (s.activeTabId === id) setActiveTab(board.tabOrder.find((t) => t !== id) ?? null);
  return true;
}

/** Delete a board, all of its tabs, and every loaded item on them (persists + syncs via del ops). */
export function deleteBoard(id: string): boolean {
  const s = boardStore.getState();
  const board = s.boards[id];
  if (!board) return false;
  const tabIds = new Set([
    ...board.tabOrder,
    ...Object.values(s.tabs).filter((t) => t.boardId === id).map((t) => t.id),
  ]);
  const itemOps: Op[] = Object.values(s.items)
    .filter((i) => tabIds.has(i.tabId))
    .map((i) => ({ t: "del", id: i.id }));
  const tabOps: Op[] = [...tabIds].map((tid) => ({ t: "delTab", id: tid }));
  apply([...itemOps, ...tabOps, { t: "delBoard", id }], { undoable: false });
  if (s.activeTabId && tabIds.has(s.activeTabId)) setActiveTab(null);
  return true;
}

export function itemsForTab(tabId: string, s: BoardState = boardStore.getState()): Item[] {
  return Object.values(s.items).filter((i) => i.tabId === tabId).sort((a, b) => a.z - b.z);
}

export function nextZ(tabId: string): number {
  const items = itemsForTab(tabId);
  return items.length ? items[items.length - 1].z + 1 : 0;
}

/** Changes that arrived from another device: kept exactly as sent (no new timestamps) and not undoable here. */
export function applyRemote(ops: Op[]): void {
  if (ops.length) applyRaw(ops);
}
