import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { CODE_RE, PULL_LIMIT, type ServerRecord, type SyncRequest, type SyncResponse } from "@/sync/protocol";

export class SyncError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Data is stored under a hash of the sync code, never the code itself. */
export function spaceFor(code: string | null): string {
  if (!code || !CODE_RE.test(code)) throw new SyncError(401, "That sync code isn't valid.");
  return createHash("sha256").update(`puffin-board:${code}`).digest("hex");
}

export type Query = { text: string; params: unknown[] };
/** Runs queries in one transaction (one round trip) and returns each one's rows. */
export type RunTx = (queries: Query[]) => Promise<Record<string, unknown>[][]>;

export const SCHEMA: Query[] = [
  { text: "CREATE SEQUENCE IF NOT EXISTS pb_seq", params: [] },
  { text: `CREATE TABLE IF NOT EXISTS pb_records (
      space text NOT NULL, kind text NOT NULL, id text NOT NULL,
      at bigint NOT NULL, deleted boolean NOT NULL DEFAULT false, data jsonb,
      seq bigint NOT NULL DEFAULT nextval('pb_seq'),
      PRIMARY KEY (space, kind, id))`, params: [] },
  { text: "CREATE INDEX IF NOT EXISTS pb_records_space_seq ON pb_records (space, seq)", params: [] },
];

/** Newest change wins per record; the changes that lost come back with the version that beat them. */
const PUSH = `WITH incoming AS (
    SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(kind text, id text, at bigint, deleted boolean, data jsonb)),
  up AS (
    INSERT INTO pb_records (space, kind, id, at, deleted, data)
    SELECT $1, kind, id, at, deleted, data FROM incoming
    ON CONFLICT (space, kind, id) DO UPDATE
      SET at = EXCLUDED.at, deleted = EXCLUDED.deleted, data = EXCLUDED.data, seq = nextval('pb_seq')
      WHERE pb_records.at < EXCLUDED.at
    RETURNING kind, id)
  SELECT r.kind, r.id, r.at, r.deleted, r.data, r.seq
  FROM pb_records r JOIN incoming i ON r.kind = i.kind AND r.id = i.id
  WHERE r.space = $1 AND NOT EXISTS (SELECT 1 FROM up WHERE up.kind = i.kind AND up.id = i.id)`;

const PULL = `SELECT kind, id, at, deleted, data, seq FROM pb_records
  WHERE space = $1 AND seq > $2 ORDER BY seq LIMIT $3`;

const toRecord = (r: Record<string, unknown>): ServerRecord => ({
  kind: r.kind as ServerRecord["kind"], id: String(r.id), at: Number(r.at), seq: Number(r.seq),
  ...(r.deleted ? { deleted: true } : { data: r.data }),
});

/** Send and receive in one round trip. */
export async function exchangeWith(run: RunTx, space: string, req: SyncRequest): Promise<SyncResponse> {
  // duplicates in one batch would make the upsert fail; the last one wins
  const byKey = new Map(req.changes.map((c) => [`${c.kind}:${c.id}`, c]));
  const incoming = JSON.stringify([...byKey.values()].map((c) => ({ kind: c.kind, id: c.id, at: Math.round(c.at), deleted: !!c.deleted, data: c.deleted ? null : c.data })));
  const [rejectedRows, pulled] = await run([
    { text: PUSH, params: [space, incoming] },
    { text: PULL, params: [space, req.since, PULL_LIMIT + 1] },
  ]);
  const more = pulled.length > PULL_LIMIT;
  const changes = pulled.slice(0, PULL_LIMIT).map(toRecord);
  return { cursor: changes.length ? changes[changes.length - 1].seq : req.since, more, changes, rejected: rejectedRows.map(toRecord) };
}

export function neonRunner(): RunTx {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) throw new SyncError(503, "Sync isn't set up on the server yet.");
  const sql = neon(url);
  return async (queries) => (await sql.transaction(queries.map((q) => sql.query(q.text, q.params)))) as Record<string, unknown>[][];
}

let schemaReady: Promise<unknown> | null = null;

export async function exchange(space: string, req: SyncRequest): Promise<SyncResponse> {
  const run = neonRunner();
  schemaReady ??= run(SCHEMA).catch((e) => { schemaReady = null; throw e; });
  await schemaReady;
  return exchangeWith(run, space, req);
}
