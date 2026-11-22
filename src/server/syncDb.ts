import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { CODE_RE, PULL_LIMIT, type ServerRecord, type SyncRequest, type SyncResponse } from "@/sync/protocol";

export class SyncError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Data is stored under a hash of the sync code, never the code itself. */
export function spaceFor(code: string | null): string {
  if (!code || !CODE_RE.test(code)) throw new SyncError(401, "That sync code isn't valid.");
  return createHash("sha256").update(`condor-canvas:${code}`).digest("hex");
}

/** Where the same code's data lived before the app was renamed from Puffin Board. */
export function legacySpaceFor(code: string | null): string {
  spaceFor(code);
  return createHash("sha256").update(`puffin-board:${code}`).digest("hex");
}

export type Query = { text: string; params: unknown[] };
/** Runs queries in one transaction (one round trip) and returns each one's rows. */
export type RunTx = (queries: Query[]) => Promise<Record<string, unknown>[][]>;

export const SCHEMA: Query[] = [
  // tables from before the rename (pb_…) keep their data under the new names
  { text: `DO $$ BEGIN
      IF to_regclass('pb_seq') IS NOT NULL AND to_regclass('cc_seq') IS NULL THEN ALTER SEQUENCE pb_seq RENAME TO cc_seq; END IF;
      IF to_regclass('pb_records') IS NOT NULL AND to_regclass('cc_records') IS NULL THEN ALTER TABLE pb_records RENAME TO cc_records; END IF;
      IF to_regclass('pb_records_space_seq') IS NOT NULL AND to_regclass('cc_records_space_seq') IS NULL THEN ALTER INDEX pb_records_space_seq RENAME TO cc_records_space_seq; END IF;
      IF to_regclass('pb_devices') IS NOT NULL AND to_regclass('cc_devices') IS NULL THEN ALTER TABLE pb_devices RENAME TO cc_devices; END IF;
    END $$`, params: [] },
  { text: "CREATE SEQUENCE IF NOT EXISTS cc_seq", params: [] },
  { text: `CREATE TABLE IF NOT EXISTS cc_records (
      space text NOT NULL, kind text NOT NULL, id text NOT NULL,
      at bigint NOT NULL, deleted boolean NOT NULL DEFAULT false, data jsonb,
      seq bigint NOT NULL DEFAULT nextval('cc_seq'),
      PRIMARY KEY (space, kind, id))`, params: [] },
  { text: "CREATE INDEX IF NOT EXISTS cc_records_space_seq ON cc_records (space, seq)", params: [] },
  { text: `CREATE TABLE IF NOT EXISTS cc_devices (
      space text NOT NULL, device text NOT NULL, name text NOT NULL, seen bigint NOT NULL,
      removed boolean NOT NULL DEFAULT false,
      PRIMARY KEY (space, device))`, params: [] },
];

/** The device says hello: listed with when it last synced. Returns whether it was removed. */
const SEEN = `INSERT INTO cc_devices (space, device, name, seen) VALUES ($1, $2, $3, $4)
  ON CONFLICT (space, device) DO UPDATE SET name = EXCLUDED.name, seen = EXCLUDED.seen
  RETURNING removed`;

/** Newest change wins per record; the changes that lost come back with the version that beat them. */
const PUSH = `WITH incoming AS (
    SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(kind text, id text, at bigint, deleted boolean, data jsonb)),
  up AS (
    INSERT INTO cc_records (space, kind, id, at, deleted, data)
    SELECT $1, kind, id, at, deleted, data FROM incoming
    -- a device removed on another device can't change anything
    WHERE NOT EXISTS (SELECT 1 FROM cc_devices d WHERE d.space = $1 AND d.device = $3 AND d.removed)
    ON CONFLICT (space, kind, id) DO UPDATE
      SET at = EXCLUDED.at, deleted = EXCLUDED.deleted, data = EXCLUDED.data, seq = nextval('cc_seq')
      WHERE cc_records.at < EXCLUDED.at
    RETURNING kind, id)
  SELECT r.kind, r.id, r.at, r.deleted, r.data, r.seq
  FROM cc_records r JOIN incoming i ON r.kind = i.kind AND r.id = i.id
  WHERE r.space = $1 AND NOT EXISTS (SELECT 1 FROM up WHERE up.kind = i.kind AND up.id = i.id)`;

const PULL = `SELECT kind, id, at, deleted, data, seq FROM cc_records
  WHERE space = $1 AND seq > $2 ORDER BY seq LIMIT $3`;

const toRecord = (r: Record<string, unknown>): ServerRecord => ({
  kind: r.kind as ServerRecord["kind"], id: String(r.id), at: Number(r.at), seq: Number(r.seq),
  ...(r.deleted ? { deleted: true } : { data: r.data }),
});

/** Send and receive in one round trip. */
export async function exchangeWith(run: RunTx, space: string, req: SyncRequest, now = Date.now()): Promise<SyncResponse> {
  // duplicates in one batch would make the upsert fail; the last one wins
  const byKey = new Map(req.changes.map((c) => [`${c.kind}:${c.id}`, c]));
  const incoming = JSON.stringify([...byKey.values()].map((c) => ({ kind: c.kind, id: c.id, at: Math.round(c.at), deleted: !!c.deleted, data: c.deleted ? null : c.data })));
  const dev = req.device;
  const out = await run([
    ...(dev ? [{ text: SEEN, params: [space, dev.id, dev.name.slice(0, 80), now] }] : []),
    { text: PUSH, params: [space, incoming, dev?.id ?? ""] },
    { text: PULL, params: [space, req.since, PULL_LIMIT + 1] },
  ]);
  if (dev && out[0][0]?.removed) throw new SyncError(410, "This device was removed from sync on another device.");
  const [rejectedRows, pulled] = dev ? out.slice(1) : out;
  const more = pulled.length > PULL_LIMIT;
  const changes = pulled.slice(0, PULL_LIMIT).map(toRecord);
  return { cursor: changes.length ? changes[changes.length - 1].seq : req.since, more, changes, rejected: rejectedRows.map(toRecord) };
}

/**
 * A sync code's data from before the rename moves to its new space name (once; numbering is kept, so
 * devices carry on from where they were). Does nothing if the new space already has data.
 */
export async function adoptLegacySpace(run: RunTx, space: string, legacy: string): Promise<void> {
  await run([
    { text: "UPDATE cc_records SET space = $1 WHERE space = $2 AND NOT EXISTS (SELECT 1 FROM cc_records WHERE space = $1)", params: [space, legacy] },
    { text: "UPDATE cc_devices SET space = $1 WHERE space = $2 AND NOT EXISTS (SELECT 1 FROM cc_devices WHERE space = $1)", params: [space, legacy] },
  ]);
}

const adopted = new Set<string>();
/** The live database for this code, with its pre-rename data moved over on first use. */
export async function liveDbFor(code: string | null): Promise<{ run: RunTx; space: string }> {
  const space = spaceFor(code);
  const run = await liveDb();
  if (!adopted.has(space)) { await adoptLegacySpace(run, space, legacySpaceFor(code)); adopted.add(space); }
  return { run, space };
}

export type DeviceRow = { id: string; name: string; seen: number };

/** The devices on a sync, most recently synced first. */
export async function listDevices(run: RunTx, space: string): Promise<DeviceRow[]> {
  const [rows] = await run([{ text: "SELECT device, name, seen FROM cc_devices WHERE space = $1 AND NOT removed ORDER BY seen DESC", params: [space] }]);
  return rows.map((r) => ({ id: String(r.device), name: String(r.name), seen: Number(r.seen) }));
}

/** Signs a device out of the sync: its next sync is turned away. */
export async function removeDevice(run: RunTx, space: string, device: string): Promise<void> {
  await run([{ text: "UPDATE cc_devices SET removed = true WHERE space = $1 AND device = $2", params: [space, device] }]);
}

export function neonRunner(): RunTx {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) throw new SyncError(503, "Sync isn't set up on the server yet.");
  const sql = neon(url);
  return async (queries) => (await sql.transaction(queries.map((q) => sql.query(q.text, q.params)))) as Record<string, unknown>[][];
}

let schemaReady: Promise<unknown> | null = null;

/** The live database, with its tables made on first use. */
export async function liveDb(): Promise<RunTx> {
  const run = neonRunner();
  schemaReady ??= run(SCHEMA).catch((e) => { schemaReady = null; throw e; });
  await schemaReady;
  return run;
}
