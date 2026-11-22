import { normalizeCode } from "@/sync/protocol";

/**
 * Puffin Board (puffin-board.vercel.app) became Condor Canvas (condor-canvas.vercel.app). A browser keeps
 * each address's data apart, so the old address sends everything through sync and opens the new one
 * with a sync link that also carries this device's settings.
 */
const DEV = process.env.NODE_ENV !== "production";
// in development, 127.0.0.1 plays the old address and localhost the new one
export const NEW_ORIGIN = DEV ? "http://localhost:3123" : "https://condor-canvas.vercel.app";
const LEGACY_HOSTS = new Set(["puffin-board.vercel.app", ...(DEV ? ["127.0.0.1"] : [])]);

export const isLegacyHost = (host: string) => LEGACY_HOSTS.has(host);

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
