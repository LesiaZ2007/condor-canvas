import { normalizeCode } from "@/sync/protocol";

/**
 * Puffin Board (puffin-board.vercel.app) became Condor Canvas, which now lives at condor.lastivka.dev.
 * A browser keeps each address's data apart, so an older address sends everything through sync and
 * opens the new one with a sync link that also carries this device's settings.
 * condor-canvas.vercel.app stays a full copy of the app: it only offers the move, and can be dismissed.
 */
const DEV = process.env.NODE_ENV !== "production";
// in development, 127.0.0.1 plays the old address and localhost the new one
export const NEW_ORIGIN = DEV ? "http://localhost:3123" : "https://condor.lastivka.dev";
const LEGACY_HOSTS = new Set(["puffin-board.vercel.app", ...(DEV ? ["127.0.0.1"] : [])]);
const OLD_HOSTS = new Set(["condor-canvas.vercel.app"]);

/** "rename": the Puffin Board address; "address": the earlier Condor Canvas address; null: nothing to offer. */
export type MoveKind = "rename" | "address" | null;
export function moveKind(host: string): MoveKind {
  if (LEGACY_HOSTS.has(host)) return "rename";
  if (OLD_HOSTS.has(host)) return "address";
  return null;
}
export const isLegacyHost = (host: string) => moveKind(host) === "rename";

/** Remembers that the new-address card was put away on this address. */
export const MOVE_DISMISSED = "cc-move-dismissed";

/** Settings that belong to the person, not to sync: carried to the new address. */
export const MOVED_PREFS = ["cc-finger-draw", "cc-pen-seen", "cc-reader-w", "cc-recent-colors", "cc-last-board"];

export function collectPrefs(): Record<string, string> {
  const out: Record<string, string> = {};
  try { for (const k of MOVED_PREFS) { const v = localStorage.getItem(k); if (v !== null) out[k] = v; } } catch { /* none */ }
  return out;
}

export function moveLink(code: string, prefs: Record<string, string>, origin = NEW_ORIGIN): string {
  const p = Object.keys(prefs).length ? `&p=${encodeURIComponent(JSON.stringify(prefs))}` : "";
  return `${origin}/sync#${code}${p}`;
}

/** The sync code (and any carried settings) from a sync link's #part. */
export function readSyncHash(hash: string): { code: string; prefs: Record<string, string> } {
  const [code, rest = ""] = hash.replace(/^#/, "").split("&p=");
  let prefs: Record<string, string> = {};
  try {
    const raw = rest ? (JSON.parse(decodeURIComponent(rest)) as Record<string, unknown>) : {};
    prefs = Object.fromEntries(Object.entries(raw).filter(([k, v]) => MOVED_PREFS.includes(k) && typeof v === "string" && v.length < 4000)) as Record<string, string>;
  } catch { prefs = {}; }
  return { code: normalizeCode(code), prefs };
}

/** Fills in carried settings this address doesn't have yet. */
export function applyPrefs(prefs: Record<string, string>): void {
  try {
    for (const [k, v] of Object.entries(prefs)) if (MOVED_PREFS.includes(k) && localStorage.getItem(k) === null) localStorage.setItem(k, v);
  } catch { /* storage unavailable */ }
}
