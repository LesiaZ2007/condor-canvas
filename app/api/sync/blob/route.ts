import { get, head, put } from "@vercel/blob";
import { legacySpaceFor, spaceFor, SyncError } from "@/server/syncDb";

export const runtime = "nodejs";
export const maxDuration = 30;

const KEY_RE = /^[\w-]{1,100}$/;
const MAX_BYTES = 4_000_000;

function keyOf(req: Request): string {
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!KEY_RE.test(key)) throw new SyncError(400, "Bad picture key.");
  return key;
}
function pathFor(req: Request): string {
  return `cc/${spaceFor(req.headers.get("x-sync-code"))}/${keyOf(req)}`;
}
/** Where a picture synced before the app was renamed is kept. */
const legacyPathFor = (req: Request) => `pb/${legacySpaceFor(req.headers.get("x-sync-code"))}/${keyOf(req)}`;
const fail = (e: unknown) => {
  const status = e instanceof SyncError ? e.status : 500;
  if (status === 500) console.error("sync picture failed", e);
  return Response.json({ error: e instanceof SyncError ? e.message : "Picture sync failed." }, { status });
};

/** Stores one picture privately (pictures never change under a key, so an existing one is kept). */
export async function PUT(req: Request) {
  try {
    const path = pathFor(req);
    const type = req.headers.get("content-type") ?? "application/octet-stream";
    if (!type.startsWith("image/")) throw new SyncError(415, "Only pictures can be synced.");
    const body = await req.arrayBuffer();
    if (body.byteLength > MAX_BYTES) throw new SyncError(413, "That picture is too large to sync.");
    const exists = await head(path).then(() => true, () => false);
    if (!exists) await put(path, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: type });
    return Response.json({ ok: true });
  } catch (e) { return fail(e); }
}

/** Returns one picture to a device that knows the sync code. */
export async function GET(req: Request) {
  try {
    const r = (await get(pathFor(req), { access: "private" }).catch(() => null)) ?? (await get(legacyPathFor(req), { access: "private" }).catch(() => null));
    if (!r || !r.stream) return Response.json({ error: "Not found." }, { status: 404 });
    return new Response(r.stream, { headers: { "content-type": r.blob.contentType || "image/webp", "cache-control": "private, max-age=31536000, immutable" } });
  } catch (e) { return fail(e); }
}
