import type { Board, Item, Tab } from "@/model/types";

export const BACKUP_VERSION = 1;
export type BlobData = { type: string; data: string }; // data: base64
export type Backup = {
  format: "condor-canvas" | "puffin-board"; version: number; savedAt: number;
  board: Board; tabs: Tab[]; items: Item[]; blobs: Record<string, BlobData>;
};
export class BackupError extends Error {}

/** Every stored picture a board refers to (photos, link snapshots, inbox pictures). */
export function blobKeysOf(board: Board, items: Item[]): string[] {
  const keys = new Set<string>();
  for (const i of items) {
    if (i.kind === "image") keys.add(i.blobKey);
    if (i.kind === "link" && i.snapshotKey) keys.add(i.snapshotKey);
  }
  for (const e of board.inbox ?? []) if (e.blobKey) keys.add(e.blobKey);
  return [...keys];
}

export function packBoard(board: Board, tabs: Tab[], items: Item[], blobs: Record<string, BlobData>): Backup {
  return { format: "condor-canvas", version: BACKUP_VERSION, savedAt: Date.now(), board, tabs, items, blobs };
}

/** Reads a backup into a new board: fresh ids everywhere, so it never clashes with what's already here. */
export function unpackBoard(raw: unknown, newId: () => string): { board: Board; tabs: Tab[]; items: Item[]; blobs: Record<string, BlobData> } {
  const f = raw as Partial<Backup> | null;
  // "puffin-board": backups made before the app was renamed open too
  if (!f || (f.format !== "condor-canvas" && f.format !== "puffin-board") || !f.board || !Array.isArray(f.tabs) || !Array.isArray(f.items)) {
    throw new BackupError("That file isn't a Condor Canvas backup.");
  }
  if ((f.version ?? 0) > BACKUP_VERSION) throw new BackupError("That backup was made by a newer Condor Canvas. Reload the app and try again.");
  const boardId = newId();
  const tabMap = new Map(f.tabs.map((t) => [t.id, newId()]));
  const itemMap = new Map(f.items.filter((i) => tabMap.has(i.tabId)).map((i) => [i.id, newId()]));
  const end = <E extends { itemId: string } | { point: unknown }>(e: E): E =>
    "itemId" in e ? ({ itemId: itemMap.get(e.itemId) ?? e.itemId } as E) : e;
  const now = Date.now();
  const tabs = f.tabs.map((t) => ({ ...t, id: tabMap.get(t.id)!, boardId }));
  const items = f.items.filter((i) => tabMap.has(i.tabId)).map((i): Item => {
    const moved = { ...i, id: itemMap.get(i.id)!, tabId: tabMap.get(i.tabId)! };
    return moved.kind === "arrow" ? { ...moved, from: end(moved.from), to: end(moved.to) } : moved;
  });
  const order = f.board.tabOrder.map((id) => tabMap.get(id)).filter((id): id is string => !!id);
  const board: Board = { ...f.board, id: boardId, tabOrder: order.length ? order : tabs.map((t) => t.id), createdAt: now, updatedAt: now };
  return { board, tabs, items, blobs: f.blobs ?? {} };
}
