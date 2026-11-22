"use client";
import type { Item } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore, subscribeOps, type Op } from "@/store/boardStore";
import { ensureTabLoaded, getDb, initApp, isTabLoaded } from "@/persist/bootstrap";
import { loadTabItems } from "@/persist/db";
import { historyDb } from "./db";
import { contentKey, restoreOps, SNAPSHOT_EVERY, toKeep, type BoardContent, type Snapshot } from "./snapshots";

/** The whole board: its tabs in order and the items on every tab, opened or not. */
export async function collectBoard(boardId: string): Promise<BoardContent | null> {
  await initApp();
  const s = boardStore.getState();
  const board = s.boards[boardId];
  if (!board) return null;
  const db = getDb();
  const tabs = board.tabOrder.map((id) => s.tabs[id]).filter(Boolean);
  const items: Item[] = [];
  for (const t of tabs) {
    const inMemory = Object.values(s.items).filter((i) => i.tabId === t.id);
    if (isTabLoaded(t.id) || !db) { items.push(...inMemory); continue; }
    // not opened yet: what's saved, with anything newer in memory (just made, not saved yet) on top
    const merged = new Map((await loadTabItems(db, t.id)).map((i) => [i.id, i]));
    for (const i of inMemory) merged.set(i.id, i);
    items.push(...merged.values());
  }
  return { board, tabs, items };
}

/** Saves how the board looks now, unless it looks exactly like the last snapshot. Returns whether one was saved. */
export async function takeSnapshot(boardId: string, now = Date.now()): Promise<boolean> {
  const [db, content] = await Promise.all([historyDb(), collectBoard(boardId)]);
  if (!db || !content) return false;
  const key = contentKey(content);
  const existing = await db.getAllFromIndex("snapshots", "byBoard", boardId);
  const last = existing.reduce<Snapshot | null>((a, b) => (!a || b.at > a.at ? b : a), null);
  if (last?.key === key) return false;
  await db.put("snapshots", { ...content, id: newId(), boardId, at: now, key });
  const keep = new Set(toKeep([...existing, { id: "", at: now }], now));
  const tx = db.transaction("snapshots", "readwrite");
  await Promise.all([...existing.filter((s) => !keep.has(s.id)).map((s) => tx.store.delete(s.id)), tx.done]);
  return true;
}

/** A board's snapshots, newest first. */
export async function listSnapshots(boardId: string): Promise<Snapshot[]> {
  const db = await historyDb();
  if (!db) return [];
  return (await db.getAllFromIndex("snapshots", "byBoard", boardId)).sort((a, b) => b.at - a.at);
}

/** Puts the board back the way a snapshot shows it. Saves today's version first; one undo reverses it. */
export async function restoreSnapshot(id: string): Promise<boolean> {
  const db = await historyDb();
  const snap = db ? await db.get("snapshots", id) : undefined;
  if (!snap) return false;
  // every tab's items in memory, so undo can bring them all back
  const board = boardStore.getState().boards[snap.boardId];
  for (const t of board?.tabOrder ?? []) await ensureTabLoaded(t);
  await takeSnapshot(snap.boardId);
  const now = await collectBoard(snap.boardId);
  if (!now) return false;
  apply(restoreOps(now, snap));
  return true;
}

// ---------- taking snapshots as you work ----------

const lastTaken = new Map<string, number>();
const dirty = new Set<string>();
let started = false;

function boardsTouched(ops: Op[]): string[] {
  const s = boardStore.getState();
  const out = new Set<string>();
  for (const op of ops) {
    if (op.t === "put") { const b = s.tabs[op.item.tabId]?.boardId; if (b) out.add(b); }
    else if (op.t === "putTab") out.add(op.tab.boardId);
    else if (op.t === "putBoard") out.add(op.board.id);
    else if (op.t === "del" || op.t === "delTab") { const b = s.activeTabId ? s.tabs[s.activeTabId]?.boardId : undefined; if (b) out.add(b); }
  }
  return [...out];
}

async function takeDue(minGap: number) {
  const now = Date.now();
  for (const b of [...dirty]) {
    if (now - (lastTaken.get(b) ?? 0) < minGap) continue;
    dirty.delete(b);
    lastTaken.set(b, now);
    try { await takeSnapshot(b, now); } catch { /* storage full or unavailable: try again next time */ dirty.add(b); }
  }
}

/** Opening a board: keep how it looked before this visit's changes. */
export async function snapshotOnOpen(boardId: string): Promise<void> {
  startHistory();
  if (Date.now() - (lastTaken.get(boardId) ?? 0) < SNAPSHOT_EVERY) return;
  lastTaken.set(boardId, Date.now());
  try { await takeSnapshot(boardId); } catch { /* not critical */ }
}

/** While boards change, a snapshot every 10 minutes (and when the app is put away). */
export function startHistory(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  subscribeOps((ops) => { for (const b of boardsTouched(ops)) dirty.add(b); });
  setInterval(() => void takeDue(SNAPSHOT_EVERY), 60_000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void takeDue(2 * 60_000); });
}
