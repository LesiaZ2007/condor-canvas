import { exchange, spaceFor, SyncError } from "@/server/syncDb";
import { invalidRequest, type SyncRequest } from "@/sync/protocol";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BODY = 4_000_000;

/** One round trip per sync: the device's changes go up, everything new comes back. */
export async function POST(req: Request) {
  try {
    const space = spaceFor(req.headers.get("x-sync-code"));
    const text = await req.text();
    if (text.length > MAX_BODY) throw new SyncError(413, "Too much at once.");
    let body: unknown;
    try { body = JSON.parse(text); } catch { throw new SyncError(400, "Expected JSON."); }
    const bad = invalidRequest(body);
    if (bad) throw new SyncError(400, bad);
    return Response.json(await exchange(space, body as SyncRequest), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const status = e instanceof SyncError ? e.status : 500;
    if (status === 500) console.error("sync failed", e);
    return Response.json({ error: e instanceof SyncError ? e.message : "Sync failed on the server." }, { status });
  }
}
