import { listDevices, liveDbFor, removeDevice, SyncError } from "@/server/syncDb";
import { DEVICE_ID_RE } from "@/sync/device";

export const runtime = "nodejs";

const fail = (e: unknown) => {
  const status = e instanceof SyncError ? e.status : 500;
  if (status === 500) console.error("devices failed", e);
  return Response.json({ error: e instanceof SyncError ? e.message : "Couldn't reach sync." }, { status });
};

/** The devices on this sync. */
export async function GET(req: Request) {
  try {
    const { run, space } = await liveDbFor(req.headers.get("x-sync-code"));
    return Response.json({ devices: await listDevices(run, space) }, { headers: { "cache-control": "no-store" } });
  } catch (e) { return fail(e); }
}

/** { action: "remove", device }: signs that device out of this sync. */
export async function POST(req: Request) {
  try {
    const { run, space } = await liveDbFor(req.headers.get("x-sync-code"));
    const body = (await req.json().catch(() => null)) as { action?: string; device?: string } | null;
    if (body?.action !== "remove" || typeof body.device !== "string" || !DEVICE_ID_RE.test(body.device)) throw new SyncError(400, "Unknown request.");
    await removeDevice(run, space, body.device);
    return Response.json({ ok: true });
  } catch (e) { return fail(e); }
}
