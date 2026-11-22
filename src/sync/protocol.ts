/** What travels between a device and the sync server. */
export type RecordKind = "board" | "tab" | "item";
export type SyncRecord = {
  kind: RecordKind;
  id: string;
  /** when the change was made on its device (ms); the newer change wins */
  at: number;
  deleted?: boolean;
  data?: unknown;
};
export type ServerRecord = SyncRecord & { seq: number };
export type SyncRequest = { since: number; changes: SyncRecord[] };
export type SyncResponse = {
  /** pass back as `since` next time */
  cursor: number;
  /** more changes are waiting: ask again straight away */
  more: boolean;
  changes: ServerRecord[];
  /** changes that lost to a newer one already on the server, with that newer version */
  rejected: ServerRecord[];
};

export const MAX_CHANGES = 400;
export const PULL_LIMIT = 500;
const KINDS = new Set<RecordKind>(["board", "tab", "item"]);

/** Checks a request body; returns an error message or null. */
export function invalidRequest(body: unknown): string | null {
  const b = body as Partial<SyncRequest> | null;
  if (!b || typeof b !== "object") return "Expected a sync request.";
  if (typeof b.since !== "number" || !Number.isFinite(b.since) || b.since < 0) return "Bad cursor.";
  if (!Array.isArray(b.changes)) return "Expected a list of changes.";
  if (b.changes.length > MAX_CHANGES) return "Too many changes at once.";
  for (const c of b.changes) {
    if (!c || !KINDS.has(c.kind) || typeof c.id !== "string" || !c.id || c.id.length > 80) return "Bad change.";
    if (typeof c.at !== "number" || !Number.isFinite(c.at)) return "Bad change time.";
    if (!c.deleted && (c.data === undefined || c.data === null)) return "Change has no data.";
  }
  return null;
}

/** The sync code is the only key: the server stores data under a hash of it, never the code itself. */
export const CODE_RE = /^[a-z2-7]{25}$/;
export const normalizeCode = (s: string) => s.toLowerCase().replace(/[^a-z2-7]/g, "");
export function newSyncCode(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  return [...rand(25)].map((b) => alphabet[b & 31]).join("");
}
export const formatCode = (code: string) => code.match(/.{1,5}/g)!.join("-");
