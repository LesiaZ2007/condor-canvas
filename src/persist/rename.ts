import { deleteDB, openDB, type IDBPDatabase } from "idb";

/**
 * Puffin Board became Condor Canvas. What a browser saved under the old names (settings "pb-…",
 * databases "puffin-…") is copied to the new ones the first time the new app runs there. The old
 * copies are left in place as a backup.
 */

const DONE_KEYS = "cc-renamed", DONE_DBS = "cc-db-renamed";

/** Copies "pb-…" settings to "cc-…" (keeping any already set under the new name). Once per browser. */
export function migrateLocalKeys(): void {
  try {
    if (typeof localStorage === "undefined" || localStorage.getItem(DONE_KEYS)) return;
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith("pb-")) old.push(k); }
    for (const k of old) {
      const v = localStorage.getItem(k);
      const nk = `cc-${k.slice(3)}`;
      if (v !== null && localStorage.getItem(nk) === null) localStorage.setItem(nk, v);
    }
    localStorage.setItem(DONE_KEYS, "1");
  } catch { /* storage unavailable: nothing to carry over */ }
}

// Runs as soon as any module that reads settings imports this one.
migrateLocalKeys();

type Copy = { from: string; to: string; upgrade: (db: IDBPDatabase) => void; stores: string[] };
const COPIES: Copy[] = [
  {
    from: "puffin-board", to: "condor-canvas", stores: ["boards", "tabs", "items", "blobs"],
    upgrade(d) {
      d.createObjectStore("boards", { keyPath: "id" }); d.createObjectStore("tabs", { keyPath: "id" });
      d.createObjectStore("items", { keyPath: "id" }).createIndex("byTab", "tabId"); d.createObjectStore("blobs");
    },
  },
  { from: "puffin-history", to: "condor-history", stores: ["snapshots"], upgrade(d) { d.createObjectStore("snapshots", { keyPath: "id" }).createIndex("byBoard", "boardId"); } },
  { from: "puffin-share", to: "condor-share", stores: ["pending"], upgrade(d) { d.createObjectStore("pending", { keyPath: "id" }); } },
];

/** Opens an old database only if it really exists (opening a missing one would create it: that's undone). */
async function openOld(name: string): Promise<IDBPDatabase | null> {
  let created = false;
  const db = await openDB(name, undefined, { upgrade(_d, oldVersion) { if (oldVersion === 0) created = true; } });
  if (created || db.objectStoreNames.length === 0) { db.close(); await deleteDB(name); return null; }
  return db;
}

let running: Promise<void> | null = null;

/** Copies the old databases into the new ones, never overwriting what's already there. Once per browser. */
export function migrateDatabases(): Promise<void> {
  running ??= (async () => {
    try {
      if (typeof indexedDB === "undefined" || localStorage.getItem(DONE_DBS)) return;
      for (const c of COPIES) {
        const old = await openOld(c.from);
        if (!old) continue;
        const to = await openDB(c.to, 1, { upgrade: (d) => c.upgrade(d as unknown as IDBPDatabase) });
        for (const store of c.stores) {
          if (!old.objectStoreNames.contains(store)) continue;
          const [keys, values] = await Promise.all([old.getAllKeys(store), old.getAll(store)]);
          const tx = to.transaction(store, "readwrite");
          const inline = tx.store.keyPath !== null;          await Promise.all(keys.map(async (k, i) => {
            if ((await tx.store.getKey(k)) !== undefined) return;
            await (inline ? tx.store.put(values[i]) : tx.store.put(values[i], k));
          }));
          await tx.done;
        }
        old.close(); to.close();
      }
      localStorage.setItem(DONE_DBS, "1");
    } catch { /* try again next start */ }
    finally { running = null; }
  })();
  return running;
}
