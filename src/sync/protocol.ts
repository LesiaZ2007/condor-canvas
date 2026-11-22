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
/** Which device is syncing, so it can be listed (and removed) on the other devices. */
export type DeviceInfo = { id: string; name: string };
export type SyncRequest = { since: number; changes: SyncRecord[]; device?: DeviceInfo };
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
  if (b.device !== undefined && (!b.device || typeof b.device.id !== "string" || !/^[a-z0-9]{8,40}$/.test(b.device.id) ||
    typeof b.device.name !== "string" || b.device.name.length > 80)) return "Bad device.";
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

/** Short one-time pairing codes: 8 characters, no look-alikes (0/O, 1/I/L). */
const PAIR_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const PAIR_RE = /^[2-9A-HJKMNP-Z]{8}$/;
export const PAIR_MINUTES = 10;
export function newPairCode(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = "";
  // 248 = 8 × 31, so every character is equally likely
  while (out.length < 8) for (const b of rand(16)) { if (b < 248 && out.length < 8) out += PAIR_ALPHABET[b % 31]; }
  return out;
}
export const formatPair = (p: string) => `${p.slice(0, 4)}-${p.slice(4)}`;

/** Whatever was typed: a short pairing code or a full sync code. */
export function readTypedCode(s: string): { kind: "pair" | "long"; code: string } | null {
  const bare = s.replace(/[\s-]/g, "");
  if (bare.length === 8 && PAIR_RE.test(bare.toUpperCase())) return { kind: "pair", code: bare.toUpperCase() };
  const long = normalizeCode(bare);
  return bare.length === 25 && CODE_RE.test(long) ? { kind: "long", code: long } : null;
}
