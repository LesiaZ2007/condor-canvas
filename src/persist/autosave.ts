import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { subscribeOps, type Op } from "@/store/boardStore";
import { writeOps, type DbHandle } from "./db";

export type SaveStatus = "ok" | "unavailable" | "error";

const statusStore = createStore<{ status: SaveStatus }>(() => ({ status: "ok" }));
export const getSaveStatus = () => statusStore.getState().status;
export const useSaveStatus = () => useStore(statusStore, (s) => s.status);
/** For saves outside the op stream (image files): shows the same "couldn't save" notice. */
export const reportSaveError = () => statusStore.setState({ status: "error" });

const RETRY_MS = 5000;
const isQuota = (e: unknown) => e instanceof DOMException && e.name === "QuotaExceededError";

const JOURNAL = "pb-journal";

/** The journal always holds exactly the ops not yet confirmed written — never older ones. */
function writeJournal(ops: Op[]): void {
  try {
    if (ops.length) localStorage.setItem(JOURNAL, JSON.stringify(ops));
    else localStorage.removeItem(JOURNAL);
  } catch { /* storage full or blocked: nothing more we can do during unload */ }
}

/** Writes ops journaled during a previous unload into IndexedDB, then clears the journal. Never throws. */
export async function replayJournal(db: DbHandle): Promise<void> {
  let ops: Op[] = [];
  try { ops = JSON.parse(localStorage.getItem(JOURNAL) ?? "[]"); } catch { ops = []; }
  if (ops.length) {
    try { await writeOps(db, ops); } catch {
      // Write what can be written, skip what can't, so one bad op never blocks start-up.
      for (const op of ops) { try { await writeOps(db, [op]); } catch { /* skip */ } }
    }
  }
  try { localStorage.removeItem(JOURNAL); } catch { /* ignore */ }
}

type Options = { delay?: number; write?: (db: DbHandle, ops: Op[]) => Promise<void> };

export function startAutosave(db: DbHandle | null, opts: Options = {}) {
  const delay = opts.delay ?? 800;
  const write = opts.write ?? writeOps;
  let buffer: Op[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();

  statusStore.setState({ status: db ? "ok" : "unavailable" });
  if (!db) return { flush: async () => {}, stop: async () => {} };

  let busy = false;
  let inflight: Op[] = [];
  let journaled = false;
  // Starts the write synchronously when idle, so a flush from `pagehide` issues its
  // IndexedDB requests before the page is torn down.
  const flush = (): Promise<void> => {
    if (timer) { clearTimeout(timer); timer = undefined; }
    if (busy) { writing = writing.then(() => flush()); return writing; }
    busy = true;
    writing = run().finally(() => { busy = false; });
    return writing;
  };

  const run = async (): Promise<void> => {
    {
      if (buffer.length === 0) return;
      const ops = buffer;
      buffer = [];
      inflight = ops;
      try {
        await write(db, ops);
        inflight = [];
        if (journaled) { writeJournal(buffer); journaled = buffer.length > 0; }
        statusStore.setState({ status: "ok" });
      } catch (e) {
        inflight = [];
        if (isQuota(e)) {
          buffer = [...ops, ...buffer];
          statusStore.setState({ status: "error" });
          scheduleRetry();
          return;
        }
        // Something in this batch can't be stored: write ops one by one and drop only the bad ones.
        const kept: Op[] = [];
        for (const op of ops) {
          try { await write(db, [op]); } catch (err) { if (isQuota(err)) kept.push(op); }
        }
        if (kept.length) {
          buffer = [...kept, ...buffer];
          statusStore.setState({ status: "error" });
          scheduleRetry();
        } else {
          statusStore.setState({ status: "ok" });
        }
      }
    }
  };

  const scheduleRetry = () => {
    if (!timer) timer = setTimeout(flush, RETRY_MS);
  };

  const off = subscribeOps((ops) => {
    buffer.push(...ops);
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, delay);
  });

  // Browsers may abort IndexedDB work while a page unloads; localStorage writes are synchronous.
  const journalUnsaved = () => {
    const pending = [...inflight, ...buffer];
    if (pending.length || journaled) { writeJournal(pending); journaled = pending.length > 0; }
  };
  const onHide = () => { journalUnsaved(); void flush(); };
  const onVis = () => { if (document.visibilityState === "hidden") { journalUnsaved(); void flush(); } };
  window.addEventListener("pagehide", onHide);
  document.addEventListener("visibilitychange", onVis);

  return {
    flush,
    stop: (): Promise<void> => {
      off();
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVis);
      return flush().then(() => { if (timer) { clearTimeout(timer); timer = undefined; } });
    },
  };
}
