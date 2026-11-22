import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { blobKeysOf } from "@/persist/backup";
import type { Snapshot } from "./snapshots";

/** Snapshots live in their own database, so adding them never needs the boards database upgraded. */
interface HistoryDB extends DBSchema {
  snapshots: { key: string; value: Snapshot; indexes: { byBoard: string } };
}

let opened: Promise<IDBPDatabase<HistoryDB> | null> | null = null;

export function historyDb(): Promise<IDBPDatabase<HistoryDB> | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  opened ??= openDB<HistoryDB>("condor-history", 1, {
    upgrade(db) { db.createObjectStore("snapshots", { keyPath: "id" }).createIndex("byBoard", "boardId"); },
  }).catch(() => null);
  return opened;
}

/** Pictures that some snapshot still shows: the clean-up mustn't remove them. Null if snapshots can't be read. */
export async function historyBlobKeys(): Promise<string[] | null> {
  const db = await historyDb();
  if (!db) return typeof indexedDB === "undefined" ? [] : null;
  const keys = new Set<string>();
  for (const s of await db.getAll("snapshots")) for (const k of blobKeysOf(s.board, s.items)) keys.add(k);
  return [...keys];
}
