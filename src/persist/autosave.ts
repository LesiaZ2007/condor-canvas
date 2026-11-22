import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { subscribeOps, type Op } from "@/store/boardStore";
import { writeOps, type DbHandle } from "./db";

export type SaveStatus = "ok" | "unavailable" | "error";

const statusStore = createStore<{ status: SaveStatus }>(() => ({ status: "ok" }));
export const getSaveStatus = () => statusStore.getState().status;
export const useSaveStatus = () => useStore(statusStore, (s) => s.status);

type Options = { delay?: number; write?: (db: DbHandle, ops: Op[]) => Promise<void> };

export function startAutosave(db: DbHandle | null, opts: Options = {}) {
  const delay = opts.delay ?? 800;
  const write = opts.write ?? writeOps;
  let buffer: Op[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();

  statusStore.setState({ status: db ? "ok" : "unavailable" });
  if (!db) return { flush: async () => {}, stop: () => {} };

  const flush = (): Promise<void> => {
    if (timer) { clearTimeout(timer); timer = undefined; }
    writing = writing.then(async () => {
      if (buffer.length === 0) return;
      const ops = buffer;
      buffer = [];
      try {
        await write(db, ops);
        statusStore.setState({ status: "ok" });
      } catch {
        buffer = [...ops, ...buffer];
        statusStore.setState({ status: "error" });
      }
    });
    return writing;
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
    stop: () => {
      off();
      if (timer) clearTimeout(timer);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
