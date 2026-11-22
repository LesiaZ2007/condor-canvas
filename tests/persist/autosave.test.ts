import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAutosave, getSaveStatus } from "@/persist/autosave";
import { apply, createBoard, resetStore, itemsForTab, type Op } from "@/store/boardStore";
import type { StickyItem } from "@/model/types";

const sticky = (id: string, tabId: string): StickyItem =>
  ({ id, tabId, kind: "sticky", text: "", x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 });

let stop: (() => void) | undefined;
beforeEach(() => { resetStore(); vi.useFakeTimers(); });
afterEach(() => { stop?.(); stop = undefined; vi.useRealTimers(); });

describe("autosave", () => {
  it("batches ops made within 800 ms into one write", async () => {
    const writes: Op[][] = [];
    const a = startAutosave({} as never, { write: async (_db, ops) => { writes.push(ops); } });
    stop = a.stop;
    const t = createBoard("B").tabOrder[0];
    for (let i = 0; i < 50; i++) apply([{ t: "put", item: sticky(`s${i}`, t) }]);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(800);
    expect(writes).toHaveLength(1);
    expect(writes[0].filter((o) => o.t === "put")).toHaveLength(50);
  });

  it("flushes immediately on pagehide", async () => {
    const writes: Op[][] = [];
    const a = startAutosave({} as never, { write: async (_db, ops) => { writes.push(ops); } });
    stop = a.stop;
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(0);
    expect(writes).toHaveLength(1);
  });

  it("without a database the app keeps working and reports unavailable", () => {
    const a = startAutosave(null);
    stop = a.stop;
    expect(getSaveStatus()).toBe("unavailable");
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    expect(itemsForTab(t)).toHaveLength(1);
  });

  it("on quota errors reports error and retries the kept ops", async () => {
    const writes: Op[][] = [];
    let fail = true;
    const a = startAutosave({} as never, {
      write: async (_db, ops) => {
        if (fail) throw new DOMException("full", "QuotaExceededError");
        writes.push(ops);
      },
    });
    stop = a.stop;
    const t = createBoard("B").tabOrder[0];
    apply([{ t: "put", item: sticky("s1", t) }]);
    await vi.advanceTimersByTimeAsync(800);
    expect(getSaveStatus()).toBe("error");
    fail = false;
    await a.flush();
    expect(getSaveStatus()).toBe("ok");
    expect(writes.flat().some((o) => o.t === "put" && o.item.id === "s1")).toBe(true);
  });
});
