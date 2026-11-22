// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { exchangeWith, listDevices, removeDevice, SCHEMA, spaceFor, type RunTx } from "@/server/syncDb";

// The exact SQL the server runs, on a real Postgres engine.
let run: RunTx;
beforeAll(async () => {
  const pg = new PGlite();
  run = (queries) => pg.transaction(async (tx) => {
    const out: Record<string, unknown>[][] = [];
    for (const q of queries) out.push((await tx.query<Record<string, unknown>>(q.text, q.params)).rows);
    return out;
  });
  await run(SCHEMA);
  await run(SCHEMA); // safe to run again
}, 60_000);

const note = (text: string) => ({ id: "n", kind: "sticky", text });

describe("devices on a sync", () => {
  const S = spaceFor("zzzzzzzzzzzzzzzzzzzzzzzzz");
  const tablet = { id: "tablet0001", name: "Android tablet · Chrome" };
  const laptop = { id: "laptop0001", name: "Windows computer · Chrome" };

  it("each device that syncs is listed, most recent first", async () => {
    await exchangeWith(run, S, { since: 0, changes: [], device: tablet }, 1000);
    await exchangeWith(run, S, { since: 0, changes: [], device: laptop }, 2000);
    expect(await listDevices(run, S)).toEqual([{ ...laptop, seen: 2000 }, { ...tablet, seen: 1000 }]);
  });

  it("a removed device is turned away, and what it sends isn't kept", async () => {
    await removeDevice(run, S, tablet.id);
    await expect(exchangeWith(run, S, { since: 0, changes: [{ kind: "item", id: "late", at: 5, data: note("x") }], device: tablet }, 3000))
      .rejects.toMatchObject({ status: 410 });
    const after = await exchangeWith(run, S, { since: 0, changes: [], device: laptop }, 4000);
    expect(after.changes.find((c) => c.id === "late")).toBeUndefined();
    expect((await listDevices(run, S)).map((d) => d.id)).toEqual([laptop.id]);
  });

  it("devices on other syncs aren't shown", async () => {
    expect(await listDevices(run, spaceFor("yyyyyyyyyyyyyyyyyyyyyyyyy"))).toEqual([]);
  });
});

describe("sync database", () => {
  it("stores, returns, and lets the newer change win", async () => {
    const A = spaceFor("abcdefghijklmnopqrstuvwxy");
    const first = await exchangeWith(run, A, { since: 0, changes: [
      { kind: "item", id: "n", at: 100, data: note("v1") },
      { kind: "tab", id: "t", at: 100, data: { id: "t", name: "Main" } },
    ] });
    expect(first.rejected).toEqual([]);
    expect(first.changes.map((c) => c.id).sort()).toEqual(["n", "t"]);
    expect(first.changes.find((c) => c.id === "n")).toMatchObject({ at: 100, data: { text: "v1" } });

    const stale = await exchangeWith(run, A, { since: first.cursor, changes: [{ kind: "item", id: "n", at: 50, data: note("old") }] });
    expect(stale.rejected).toHaveLength(1);
    expect(stale.rejected[0]).toMatchObject({ id: "n", at: 100, data: { text: "v1" } });
    expect(stale.changes).toEqual([]);

    const newer = await exchangeWith(run, A, { since: first.cursor, changes: [{ kind: "item", id: "n", at: 200, data: note("v2") }] });
    expect(newer.rejected).toEqual([]);
    expect(newer.changes).toHaveLength(1);
    expect(newer.cursor).toBeGreaterThan(first.cursor);

    const del = await exchangeWith(run, A, { since: newer.cursor, changes: [{ kind: "item", id: "n", at: 300, deleted: true }] });
    expect(del.changes[0]).toMatchObject({ id: "n", deleted: true });
    expect(del.changes[0].data).toBeUndefined();
  });

  it("keeps each sync code's boards apart, and pages long pulls", async () => {
    const B = spaceFor("bbbbbbbbbbbbbbbbbbbbbbbbb");
    expect((await exchangeWith(run, B, { since: 0, changes: [] })).changes).toEqual([]);
    const many = Array.from({ length: 400 }, (_, i) => ({ kind: "item" as const, id: `i${i}`, at: 1, data: { i } }));
    await exchangeWith(run, B, { since: 0, changes: many });
    await exchangeWith(run, B, { since: 0, changes: many.map((m) => ({ ...m, id: `j${m.id}` })) });
    const page1 = await exchangeWith(run, B, { since: 0, changes: [] });
    expect(page1.changes).toHaveLength(500);
    expect(page1.more).toBe(true);
    const page2 = await exchangeWith(run, B, { since: page1.cursor, changes: [] });
    expect(page2.changes).toHaveLength(300);
    expect(page2.more).toBe(false);
  });

  it("a repeated record in one batch doesn't break the upload", async () => {
    const C = spaceFor("ccccccccccccccccccccccccc");
    const r = await exchangeWith(run, C, { since: 0, changes: [
      { kind: "item", id: "x", at: 1, data: note("a") }, { kind: "item", id: "x", at: 2, data: note("b") },
    ] });
    expect(r.changes).toHaveLength(1);
    expect(r.changes[0]).toMatchObject({ data: { text: "b" } });
  });

  it("refuses codes that aren't real sync codes", () => {
    expect(() => spaceFor("short")).toThrow();
    expect(() => spaceFor(null)).toThrow();
  });
});
