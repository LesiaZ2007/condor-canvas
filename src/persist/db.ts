import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Board, Item, Tab } from "@/model/types";
import type { Op } from "@/store/boardStore";

interface CondorDB extends DBSchema {
  boards: { key: string; value: Board };
  tabs: { key: string; value: Tab };
  items: { key: string; value: Item; indexes: { byTab: string } };
  blobs: { key: string; value: Blob };
}

export type DbHandle = IDBPDatabase<CondorDB>;

export async function openDb(name = "condor-canvas"): Promise<DbHandle | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    return await openDB<CondorDB>(name, 1, {
      upgrade(db) {
        db.createObjectStore("boards", { keyPath: "id" });
        db.createObjectStore("tabs", { keyPath: "id" });
        db.createObjectStore("items", { keyPath: "id" }).createIndex("byTab", "tabId");
        db.createObjectStore("blobs");
      },
    });
  } catch {
    return null;
  }
}

export async function loadAll(db: DbHandle): Promise<{ boards: Board[]; tabs: Tab[] }> {
  const [boards, tabs] = await Promise.all([db.getAll("boards"), db.getAll("tabs")]);
  return { boards, tabs };
}

export function loadTabItems(db: DbHandle, tabId: string): Promise<Item[]> {
  return db.getAllFromIndex("items", "byTab", tabId);
}

export async function writeOps(db: DbHandle, ops: Op[]): Promise<void> {
  const tx = db.transaction(["boards", "tabs", "items"], "readwrite");
  // Tabs deleted in this batch and not put back later in it (undo can restore a tab within one save)
  const deletedTabs = new Set<string>();
  // Issue every plain request synchronously first; cursor work for deleted tabs comes after.
  for (const op of ops) {
    switch (op.t) {
      case "put": tx.objectStore("items").put(op.item); break;
      case "del": tx.objectStore("items").delete(op.id); break;
      case "putTab": tx.objectStore("tabs").put(op.tab); deletedTabs.delete(op.tab.id); break;
      case "delTab": tx.objectStore("tabs").delete(op.id); deletedTabs.add(op.id); break;
      case "putBoard": tx.objectStore("boards").put(op.board); break;
      case "delBoard": tx.objectStore("boards").delete(op.id); break;
    }
  }
  const idx = tx.objectStore("items").index("byTab");
  for (const id of deletedTabs) {
    for (let cur = await idx.openCursor(id); cur; cur = await cur.continue()) await cur.delete();
  }
  await tx.done;
}

export async function putBlob(db: DbHandle, key: string, blob: Blob): Promise<void> {
  await db.put("blobs", blob, key);
}

export function getBlob(db: DbHandle, key: string): Promise<Blob | undefined> {
  return db.get("blobs", key);
}
