import type { Board, Item, Tab } from "@/model/types";
import type { BoardState, Op } from "@/store/boardStore";
import type { RecordKind, ServerRecord, SyncRecord } from "./protocol";

export const keyOf = (kind: RecordKind, id: string) => `${kind}:${id}`;
export const splitKey = (key: string) => { const i = key.indexOf(":"); return { kind: key.slice(0, i) as RecordKind, id: key.slice(i + 1) }; };

/** Finds the current local version of something (memory first, then storage); undefined = gone. */
export type Lookup = (kind: RecordKind, id: string) => Promise<Board | Tab | Item | undefined>;

const tabSig = (t: Tab) => `${t.boardId}\u0000${t.name}`;

/**
 * Which records an edit touched, and when. Tab camera moves are left out (each device keeps its own
 * view), using `tabSeen` to remember each tab's last name/board.
 */
export function changedKeys(ops: Op[], now: number, tabSeen: Map<string, string>): { key: string; at: number }[] {
  const out: { key: string; at: number }[] = [];
  for (const op of ops) {
    switch (op.t) {
      case "put": out.push({ key: keyOf("item", op.item.id), at: op.item.updatedAt || now }); break;
      case "del": out.push({ key: keyOf("item", op.id), at: now }); break;
      case "putBoard": out.push({ key: keyOf("board", op.board.id), at: op.board.updatedAt || now }); break;
      case "delBoard": out.push({ key: keyOf("board", op.id), at: now }); break;
      case "delTab": tabSeen.delete(op.id); out.push({ key: keyOf("tab", op.id), at: now }); break;
      case "putTab": {
        const sig = tabSig(op.tab);
        if (tabSeen.get(op.tab.id) === sig) break;
        tabSeen.set(op.tab.id, sig);
        out.push({ key: keyOf("tab", op.tab.id), at: now });
        break;
      }
    }
  }
  return out;
}

/** The record to send for a key: the current version, or a deletion. */
export async function recordFor(key: string, at: number, lookup: Lookup): Promise<SyncRecord> {
  const { kind, id } = splitKey(key);
  const cur = await lookup(kind, id);
  if (!cur) return { kind, id, at, deleted: true };
  if (kind === "tab") { const { camera: _view, ...rest } = cur as Tab; void _view; return { kind, id, at, data: rest }; }
  return { kind, id, at, data: cur };
}

const ORDER: Record<RecordKind, number> = { board: 0, tab: 1, item: 2 };

/** Turns arriving records into board changes: things first (boards → tabs → items), deletions last (items → tabs → boards). */
export function remoteOps(records: ServerRecord[], s: BoardState, dirty: Set<string>): Op[] {
  const latest = new Map<string, ServerRecord>();
  for (const r of records) latest.set(keyOf(r.kind, r.id), r);
  const puts: Op[] = [], dels: Op[] = [];
  const sorted = [...latest.values()].sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  for (const r of sorted) {
    if (dirty.has(keyOf(r.kind, r.id))) continue;
    if (r.deleted) {
      if (r.kind === "item" && s.items[r.id]) dels.unshift({ t: "del", id: r.id });
      if (r.kind === "tab" && s.tabs[r.id]) dels.push({ t: "delTab", id: r.id });
      if (r.kind === "board" && s.boards[r.id]) dels.push({ t: "delBoard", id: r.id });
      continue;
    }
    if (r.kind === "item") {
      const item = r.data as Item;
      if (s.items[r.id]?.updatedAt === r.at) continue; // already have this version (our own echo)
      puts.push({ t: "put", item });
    } else if (r.kind === "tab") {
      const t = r.data as Omit<Tab, "camera">;
      const local = s.tabs[r.id];
      if (local && local.name === t.name && local.boardId === t.boardId) continue;
      puts.push({ t: "putTab", tab: { ...t, camera: local?.camera ?? { x: 0, y: 0, zoom: 1 } } });
    } else {
      const b = r.data as Board;
      if (s.boards[r.id]?.updatedAt === r.at && JSON.stringify(s.boards[r.id]) === JSON.stringify(b)) continue;
      puts.push({ t: "putBoard", board: b });
    }
  }
  return [...puts, ...dels];
}

const words = (i: Item | undefined) =>
  i?.kind === "sticky" ? i.text : i?.kind === "text" ? JSON.stringify(i.doc) : null;

/**
 * Our change lost to a newer one from another device. Take theirs; if it was writing (a note or
 * sticky) and the words differ, keep ours as a copy beside it so nothing typed is lost.
 */
export function resolveRejected(rejected: ServerRecord[], s: BoardState, newId: () => string, now: number): Op[] {
  const ops: Op[] = [];
  for (const r of rejected) {
    if (r.kind === "item") {
      const local = s.items[r.id];
      const theirs = r.deleted ? undefined : (r.data as Item);
      const mine = words(local);
      if (local && mine !== null && mine.length > 2 && mine !== words(theirs)) {
        ops.push({ t: "put", item: { ...local, id: newId(), x: local.x + 24, y: local.y + 24, updatedAt: now } });
      }
    }
    ops.push(...remoteOps([r], s, new Set()).filter((o) => o.t !== "put" || o.item.id === r.id));
  }
  return ops;
}
