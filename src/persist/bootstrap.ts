"use client";
import { boardStore, deleteTab, hydrate } from "@/store/boardStore";
import { openDb, loadAll, loadTabItems, type DbHandle } from "./db";
import { replayJournal, startAutosave } from "./autosave";
import { removeUnusedBlobs } from "./gc";
import { migrateDatabases } from "./rename";
import { historyBlobKeys } from "@/history/db";
import { warmPaths } from "@/ink/pathCache";

let ready: Promise<void> | null = null;
let db: DbHandle | null = null;
const loadedTabs = new Set<string>();
export const isTabLoaded = (tabId: string) => loadedTabs.has(tabId);

export const getDb = () => db;

/** Opens the local database once, loads boards and tabs, starts autosave. */
export function initApp(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await migrateDatabases(); // boards saved under the old app name come along
      db = await openDb();
      if (db) {
        await replayJournal(db);
        const { boards, tabs } = await loadAll(db);
        hydrate({
          boards: Object.fromEntries(boards.map((b) => [b.id, b])),
          tabs: Object.fromEntries(tabs.map((t) => [t.id, t])),
        });
        // Pictures whose cards were deleted in earlier sessions (nothing can undo back to them now).
        // pictures that a saved version of a board still shows are kept; if versions can't be read, nothing is removed
        const pending = Object.values(boardStore.getState().items);
        void historyBlobKeys().then((inHistory) => (inHistory ? removeUnusedBlobs(db!, pending, inHistory) : 0)).catch(() => {});
      }
      startAutosave(db);
    })();
  }
  return ready;
}

export async function ensureTabLoaded(tabId: string): Promise<void> {
  await initApp();
  if (loadedTabs.has(tabId) || !db) { loadedTabs.add(tabId); return; }
  const items = await loadTabItems(db, tabId);
  hydrate({ items: { ...Object.fromEntries(items.map((i) => [i.id, i])), ...boardStore.getState().items } });
  warmPaths(items);
  loadedTabs.add(tabId);
}

/** Loads a tab's items before deleting it so undo can restore everything. */
export async function deleteTabSafely(tabId: string): Promise<boolean> {
  await ensureTabLoaded(tabId);
  return deleteTab(tabId);
}
