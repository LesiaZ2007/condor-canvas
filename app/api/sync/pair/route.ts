import { neonRunner, SyncError, type RunTx } from "@/server/syncDb";
import { claimPairing, createPairing, PAIR_SCHEMA } from "@/server/pairing";
import { CODE_RE, PAIR_RE } from "@/sync/protocol";

export const runtime = "nodejs";

let ready: Promise<unknown> | null = null;
async function db(): Promise<RunTx> {
  const run = neonRunner();
  ready ??= run(PAIR_SCHEMA).catch((e) => { ready = null; throw e; });
  await ready;
  return run;
}

/**
 * create: the syncing device (sends its full code) gets a one-time 8-character code for 10 minutes.
 * claim: the new device swaps that short code for the full one.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { action?: string; pair?: string } | null;
    if (body?.action === "create") {
      const code = req.headers.get("x-sync-code");
      if (!code || !CODE_RE.test(code)) throw new SyncError(401, "That sync code isn't valid.");
      return Response.json(await createPairing(await db(), code), { headers: { "cache-control": "no-store" } });
    }
    if (body?.action === "claim") {
      const pair = String(body.pair ?? "").toUpperCase();
      if (!PAIR_RE.test(pair)) throw new SyncError(400, "That code isn't the right shape.");
      const code = await claimPairing(await db(), pair);
      if (!code) throw new SyncError(404, "That code has expired or was already used. Make a new one on your other device.");
      return Response.json({ code }, { headers: { "cache-control": "no-store" } });
    }
    throw new SyncError(400, "Unknown request.");
  } catch (e) {
    const status = e instanceof SyncError ? e.status : 500;
    if (status === 500) console.error("pairing failed", e);
    return Response.json({ error: e instanceof SyncError ? e.message : "Pairing failed on the server." }, { status });
  }
}
