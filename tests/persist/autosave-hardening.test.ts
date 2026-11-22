import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAutosave, getSaveStatus, replayJournal } from "@/persist/autosave";
import { openDb, writeOps, loadTabItems } from "@/persist/db";
import { apply, createBoard, resetStore, type Op } from "@/store/boardStore";
import type { StickyItem } from "@/model/types";

const sticky = (id: string, tabId: string): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "", x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 });

beforeEach(() => { resetStore(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

describe("autosave hardening", () => {
  it("stop() flushes pending ops", async () => {
    const writes: Op[][] = [];
    const a = startAutosave({} as never, { write: async (_d, ops) => { writes.push(ops); } });
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    await a.stop();
    expect(writes.flat().some((o) => o.t === "put")).toBe(true);
  });

  it("retries on its own after a failed write", async () => {
    let fail = true;
    const writes: Op[][] = [];
    const a = startAutosave({} as never, {
      write: async (_d, ops) => { if (fail) throw new DOMException("full", "QuotaExceededError"); writes.push(ops); },
    });
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    await vi.advanceTimersByTimeAsync(800);
    expect(getSaveStatus()).toBe("error");
    fail = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(getSaveStatus()).toBe("ok");
    expect(writes.flat().length).toBeGreaterThan(0);
    await a.stop();
  });

  it("an op that can never be written does not block later ops", async () => {
    const written: Op[] = [];
    const a = startAutosave({} as never, {
      write: async (_d, ops) => {
        if (ops.some((o) => o.t === "put" && o.item.id === "bad")) throw new DOMException("x", "DataCloneError");
        written.push(...ops);
      },
    });
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("bad", t) }]);
    apply([{ t: "put", item: sticky("good", t) }]);
    await vi.advanceTimersByTimeAsync(800);
    expect(written.some((o) => o.t === "put" && o.item.id === "good")).toBe(true);
    await a.stop();
  });
});

describe("unload journal", () => {
  it("pagehide writes unsaved ops to a synchronous journal that replays on next start", async () => {
    localStorage.clear();
    const a = startAutosave({} as never, { write: () => new Promise(() => {}) }); // write never lands
    const t = createBoard("Hoopoe").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    window.dispatchEvent(new Event("pagehide"));
    expect(localStorage.getItem("cc-journal")).toContain("s1");
    void a.stop();

    vi.useRealTimers();
    const db = (await openDb(`j-${Math.random()}`))!;
    await replayJournal(db);
    expect(await loadTabItems(db, t)).toHaveLength(1);
    expect(localStorage.getItem("cc-journal")).toBeNull();
  });
});

describe("db delTab", () => {
  it("deletes the tab's stored items even if they were never loaded", async () => {
    vi.useRealTimers();
    const db = (await openDb(`t-${Math.random()}`))!;
    await writeOps(db, [{ t: "put", item: sticky("s1", "tX") }]);
    await writeOps(db, [{ t: "delTab", id: "tX" }]);
    expect(await loadTabItems(db, "tX")).toEqual([]);
  });
});
