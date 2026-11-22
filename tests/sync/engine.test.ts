import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MemoryServer } from "@/sync/memoryServer";
import { disableSync, enableSync, syncNow, syncStore } from "@/sync/engine";
import { apply, boardStore, createBoard } from "@/store/boardStore";
import type { StickyItem } from "@/model/types";
import type { SyncRequest } from "@/sync/protocol";
import { initApp } from "@/persist/bootstrap";

const CODE = "abcdefghijklmnopqrstuvwxy";
let server: MemoryServer;
let calls = 0;
const realFetch = globalThis.fetch;
const sticky = (id: string, tabId: string, text: string, at: number): StickyItem =>
  ({ id, tabId, kind: "sticky", text, x: 0, y: 0, w: 180, h: 180, z: 1, rot: 0, updatedAt: at });

beforeEach(async () => {
  await initApp();
  server = new MemoryServer();
  calls = 0;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (url === "/api/sync") {
      calls++;
      const code = (init!.headers as Record<string, string>)["x-sync-code"];
      return Response.json(server.exchange(code, JSON.parse(String(init!.body)) as SyncRequest));
    }
    return new Response(null, { status: 404 });
  }) as typeof fetch;
});
afterEach(() => { disableSync(); globalThis.fetch = realFetch; });

describe("sync on this device", () => {
  it("sends what's here, receives what the other device made, and keeps both in step", async () => {
    const board = createBoard("Hoopoe");
    const tabId = board.tabOrder[0];
    apply([{ t: "put", item: sticky("mine", tabId, "brass rod", 1000) }]);
    // the other device already has a note on the same tab
    server.exchange(CODE, { since: 0, changes: [{ kind: "item", id: "theirs", at: 900, data: sticky("theirs", tabId, "cam timing", 900) }] });

    await enableSync(CODE);
    await syncNow();
    expect(syncStore.getState().status).toBe("ok");
    expect((boardStore.getState().items.theirs as StickyItem).text).toBe("cam timing");
    const onServer = server.exchange(CODE, { since: 0, changes: [] }).changes.map((c) => c.id);
    expect(onServer).toEqual(expect.arrayContaining(["mine", "theirs", board.id, tabId]));

    // a later edit here goes up; a deletion there comes down
    apply([{ t: "put", item: { ...(boardStore.getState().items.mine as StickyItem), text: "brass rod 3mm" } }]);
    server.exchange(CODE, { since: 0, changes: [{ kind: "item", id: "theirs", at: Date.now() + 5000, deleted: true }] });
    await syncNow();
    expect(boardStore.getState().items.theirs).toBeUndefined();
    const mine = server.exchange(CODE, { since: 0, changes: [] }).changes.find((c) => c.id === "mine");
    expect(mine?.data).toMatchObject({ text: "brass rod 3mm" });
  });

  it("when both devices edited the same note, the newer wins and the other words are kept as a copy", async () => {
    const board = createBoard("B");
    const tabId = board.tabOrder[0];
    await enableSync(CODE);
    await syncNow();
    apply([{ t: "put", item: sticky("n", tabId, "4mm axle", Date.now()) }]);
    // meanwhile the other device saved a newer version
    server.exchange(CODE, { since: 0, changes: [{ kind: "item", id: "n", at: Date.now() + 60_000, data: sticky("n", tabId, "3mm axle", Date.now() + 60_000) }] });
    await syncNow();
    const texts = Object.values(boardStore.getState().items).filter((i) => i.kind === "sticky" && i.tabId === tabId).map((i) => (i as StickyItem).text).sort();
    expect(texts).toEqual(["3mm axle", "4mm axle"]);
    expect((boardStore.getState().items.n as StickyItem).text).toBe("3mm axle");
  });

  it("marks what arrives from the other device, but not the first download when joining", async () => {
    const { arrivalStore, arrived } = await import("@/sync/arrivals");
    arrivalStore.setState({ items: {}, boards: {} });
    const board = createBoard("D");
    const tabId = board.tabOrder[0];
    server.exchange(CODE, { since: 0, changes: [{ kind: "item", id: "old", at: 900, data: sticky("old", tabId, "from before", 900) }] });
    await enableSync(CODE);
    await syncNow();
    expect(arrived("old", Date.now())).toBe(false);
    server.exchange(CODE, { since: 0, changes: [{ kind: "item", id: "new", at: Date.now(), data: sticky("new", tabId, "just now", Date.now()) }] });
    await syncNow();
    expect(arrived("new", Date.now())).toBe(true);
    expect(arrivalStore.getState().boards[board.id]).toBeDefined();
  });

  it("says which device it is, and turns sync off here if it was removed on another device", async () => {
    let device: { id: string; name: string } | undefined;
    let removed = false;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init!.body)) as SyncRequest;
      device = body.device;
      if (removed) return Response.json({ error: "This device was removed from sync on another device." }, { status: 410 });
      return Response.json(server.exchange(CODE, body));
    }) as typeof fetch;
    await enableSync(CODE);
    await syncNow();
    expect(device?.id).toMatch(/^[a-z0-9]{12,}$/);
    expect(device?.name).toBeTruthy();
    removed = true;
    await syncNow();
    expect(syncStore.getState()).toMatchObject({ status: "off", code: null, message: "This device was removed from sync on another device." });
  });

  it("moving around a tab sends nothing", async () => {
    const board = createBoard("C");
    await enableSync(CODE);
    await syncNow();
    const before = calls;
    const t = boardStore.getState().tabs[board.tabOrder[0]];
    apply([{ t: "putTab", tab: { ...t, camera: { x: 50, y: 50, zoom: 2 } } }], { undoable: false });
    await syncNow();
    const sent = server.exchange(CODE, { since: 0, changes: [] }).changes.filter((c) => c.id === t.id);
    expect(sent).toHaveLength(1);
    expect(calls).toBe(before + 1);
  });
});
