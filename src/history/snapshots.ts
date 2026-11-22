import type { Board, Item, Tab } from "@/model/types";
import type { Op } from "@/store/boardStore";

/** Everything on one board: the board, its tabs (in order) and every item on them. */
export type BoardContent = { board: Board; tabs: Tab[]; items: Item[] };
export type Snapshot = BoardContent & { id: string; boardId: string; at: number; key: string };

const HOUR = 3_600_000, DAY = 24 * HOUR;
export const SNAPSHOT_EVERY = 10 * 60_000;

/** Keeps every snapshot from the last day, then the latest of each calendar day for 30 days. */
export function toKeep(snaps: { id: string; at: number }[], now: number): string[] {
  const keep: string[] = [];
  const dayBest = new Map<string, { id: string; at: number }>();
  for (const s of snaps) {
    if (now - s.at < DAY) { keep.push(s.id); continue; }
    if (now - s.at > 30 * DAY) continue;
    const d = new Date(s.at).toDateString();
    const cur = dayBest.get(d);
    if (!cur || s.at > cur.at) dayBest.set(d, s);
  }
  return [...keep, ...[...dayBest.values()].map((s) => s.id)];
}

/** A fingerprint of what's on the board, ignoring save times, where each tab is scrolled to, and order. */
export function contentKey(c: BoardContent): string {
  const strip = <T extends { updatedAt?: number }>(o: T) => ({ ...o, updatedAt: 0 });
  const items = [...c.items].sort((a, b) => (a.id < b.id ? -1 : 1)).map(strip);
  const tabs = c.tabs.map(({ camera: _camera, ...t }) => t);
  const json = JSON.stringify([strip(c.board), tabs, items]);
  let h = 5381;
  for (let i = 0; i < json.length; i++) h = ((h * 33) ^ json.charCodeAt(i)) >>> 0;
  return `${json.length}:${h.toString(36)}`;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The changes that turn the board as it is `now` back into `then`. */
export function restoreOps(now: BoardContent, then: BoardContent): Op[] {
  const ops: Op[] = [];
  const nowTabs = new Map(now.tabs.map((t) => [t.id, t]));
  const nowItems = new Map(now.items.map((i) => [i.id, i]));
  const thenItems = new Set(then.items.map((i) => i.id));
  const thenTabs = new Set(then.tabs.map((t) => t.id));
  // tabs first, keeping where each open tab is scrolled to
  for (const t of then.tabs) {
    const cur = nowTabs.get(t.id);
    if (cur && cur.name === t.name && cur.boardId === t.boardId) continue;
    ops.push({ t: "putTab", tab: { ...t, camera: cur?.camera ?? t.camera } });
  }
  for (const i of then.items) {
    const cur = nowItems.get(i.id);
    if (cur && same({ ...cur, updatedAt: 0 }, { ...i, updatedAt: 0 })) continue;
    ops.push({ t: "put", item: i });
  }
  for (const i of now.items) if (!thenItems.has(i.id)) ops.push({ t: "del", id: i.id });
  for (const t of now.tabs) if (!thenTabs.has(t.id)) ops.push({ t: "delTab", id: t.id });
  // the board itself; things waiting in today's inbox stay
  const board: Board = { ...then.board, inbox: now.board.inbox };
  if (!same({ ...board, updatedAt: 0 }, { ...now.board, updatedAt: 0 })) ops.push({ t: "putBoard", board });
  return ops;
}
