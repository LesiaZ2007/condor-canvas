import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { subscribeOps, type Op } from "@/store/boardStore";
import { writeOps, type DbHandle } from "./db";

export type SaveStatus = "ok" | "unavailable" | "error";

const statusStore = createStore<{ status: SaveStatus }>(() => ({ status: "ok" }));
export const getSaveStatus = () => statusStore.getState().status;
export const useSaveStatus = () => useStore(statusStore, (s) => s.status);

const RETRY_MS = 5000;
const isQuota = (e: unknown) => e instanceof DOMException && e.name === "QuotaExceededError";

type Options ={ delay?: number; write?: (db: DbHandle, ops: Op[]) => Promise<void> };

export function startAutosave(db: DbHandle | null, opts: Options = {}) {
  const delay = opts.delay ?? 800;
  const write = opts.write ?? writeOps;
  let buffer: Op[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();

  statusStore.setState({ status: db ? "ok" : "unavailable" });
  if (!db) return { flush: async () => {}, stop: async () => {} };

  const flush = (): Promise<void> => {
    if (timer) { clearTimeout(timer); timer = undefined; }
    writing = writing.then(async () => {
      if (buffer.length === 0) return;
      const ops = buffer;
      buffer = [];
      try {
        await write(db, ops);
        statusStore.setState({ status: "ok" });
      } catch (e) {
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
    });
    return writing;
  };

  const scheduleRetry = () => {
    if (!timer) timer = setTimeout(flush, RETRY_MS);
  };

  const off = subscribeOps((ops) => {
    buffer.push(...ops);
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, delay);
  });

  const onHide = () => { void flush(); };
  const onVis = () => { if (document.visibilityState === "hidden") void flush(); };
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
