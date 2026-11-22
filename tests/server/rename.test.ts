// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { adoptLegacySpace, exchangeWith, legacySpaceFor, listDevices, SCHEMA, spaceFor, type RunTx } from "@/server/syncDb";

// The sync database as Puffin Board left it: old table names, data under the old space names.
let run: RunTx;
const CODE = "lmnopqrstuvwxyz234567abcd";
beforeAll(async () => {
  const pg = new PGlite();
  run = (queries) => pg.transaction(async (tx) => {
    const out: Record<string, unknown>[][] = [];
    for (const q of queries) out.push((await tx.query<Record<string, unknown>>(q.text, q.params)).rows);
    return out;
  });
  await run([
    { text: "CREATE SEQUENCE pb_seq", params: [] },
    { text: "CREATE TABLE pb_records (space text NOT NULL, kind text NOT NULL, id text NOT NULL, at bigint NOT NULL, deleted boolean NOT NULL DEFAULT false, data jsonb, seq bigint NOT NULL DEFAULT nextval('pb_seq'), PRIMARY KEY (space, kind, id))", params: [] },
    { text: "CREATE INDEX pb_records_space_seq ON pb_records (space, seq)", params: [] },
    { text: "CREATE TABLE pb_devices (space text NOT NULL, device text NOT NULL, name text NOT NULL, seen bigint NOT NULL, removed boolean NOT NULL DEFAULT false, PRIMARY KEY (space, device))", params: [] },
    { text: "INSERT INTO pb_records (space, kind, id, at, data) VALUES ($1, 'item', 'n1', 100, '{\"text\":\"brass rod\"}')", params: [legacySpaceFor(CODE)] },
    { text: "INSERT INTO pb_devices (space, device, name, seen) VALUES ($1, 'tablet0001', 'Android tablet', 50)", params: [legacySpaceFor(CODE)] },
  ]);
  await run(SCHEMA);
  await run(SCHEMA); // safe to run again
}, 60_000);

describe("sync data from before the rename", () => {
  it("the old tables are renamed, keeping their data and numbering", async () => {
    const [[t]] = await run([{ text: "SELECT to_regclass('cc_records') AS r, to_regclass('pb_records') AS o", params: [] }]);
    expect(t).toMatchObject({ r: "cc_records", o: null });
  });

  it("the same sync code finds its boards and devices under the new name", async () => {
    const space = spaceFor(CODE);
    expect(space).not.toBe(legacySpaceFor(CODE));
    await adoptLegacySpace(run, space, legacySpaceFor(CODE));
    const res = await exchangeWith(run, space, { since: 0, changes: [] });
    expect(res.changes).toEqual([expect.objectContaining({ id: "n1", data: { text: "brass rod" } })]);
    expect((await listDevices(run, space)).map((d) => d.id)).toEqual(["tablet0001"]);
    // new changes keep numbering after the old ones
    const next = await exchangeWith(run, space, { since: res.cursor, changes: [{ kind: "item", id: "n2", at: 200, data: { text: "new" } }] });
    expect(next.changes[0].seq).toBeGreaterThan(res.cursor);
  });

  it("adopting again (or for a code that never synced) changes nothing", async () => {
    await adoptLegacySpace(run, spaceFor(CODE), legacySpaceFor(CODE));
    const other = "aaaaaaaaaaaaaaaaaaaaaaaaa";
    await adoptLegacySpace(run, spaceFor(other), legacySpaceFor(other));
    expect((await exchangeWith(run, spaceFor(other), { since: 0, changes: [] })).changes).toEqual([]);
    expect((await exchangeWith(run, spaceFor(CODE), { since: 0, changes: [] })).changes).toHaveLength(2);
  });
});
