import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { newPairCode, PAIR_MINUTES } from "@/sync/protocol";
import type { Query, RunTx } from "./syncDb";

export const PAIR_SCHEMA: Query[] = [
  { text: "CREATE TABLE IF NOT EXISTS pb_pairs (id text PRIMARY KEY, locked text NOT NULL, expires bigint NOT NULL)", params: [] },
];

const idOf = (pair: string) => createHash("sha256").update(`puffin-pair:${pair}`).digest("hex");
const keyOf = (pair: string, salt: Buffer) => scryptSync(pair, salt, 32);

/** The real sync code, locked with the short code: the database never holds it readable. */
export function lockCode(code: string, pair: string): string {
  const salt = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyOf(pair, salt), iv);
  const body = Buffer.concat([c.update(code, "utf8"), c.final()]);
  return Buffer.concat([salt, iv, c.getAuthTag(), body]).toString("base64");
}

export function unlockCode(locked: string, pair: string): string | null {
  try {
    const b = Buffer.from(locked, "base64");
    const salt = b.subarray(0, 16), iv = b.subarray(16, 28), tag = b.subarray(28, 44), body = b.subarray(44);
    const d = createDecipheriv("aes-256-gcm", keyOf(pair, salt), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch { return null; }
}

/** Makes a one-time short code for the device that's already syncing. */
export async function createPairing(run: RunTx, code: string, now = Date.now()): Promise<{ pair: string; expiresAt: number }> {
  const pair = newPairCode();
  const expiresAt = now + PAIR_MINUTES * 60_000;
  await run([
    { text: "DELETE FROM pb_pairs WHERE expires < $1", params: [now] },
    { text: "INSERT INTO pb_pairs (id, locked, expires) VALUES ($1, $2, $3)", params: [idOf(pair), lockCode(code, pair), expiresAt] },
  ]);
  return { pair, expiresAt };
}

/** Swaps a short code for the real one, once; null if wrong, used or expired. */
export async function claimPairing(run: RunTx, pair: string, now = Date.now()): Promise<string | null> {
  const [rows] = await run([{ text: "DELETE FROM pb_pairs WHERE id = $1 RETURNING locked, expires", params: [idOf(pair)] }]);
  const row = rows[0];
  if (!row || Number(row.expires) < now) return null;
  return unlockCode(String(row.locked), pair);
}
