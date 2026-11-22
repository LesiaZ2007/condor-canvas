import { errorJson, fetchPublic, FetchError } from "@/server/fetchPublic";
import { isShotPlaceholder } from "@/server/meta";

export const runtime = "nodejs";
export const maxDuration = 30;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A link's preview image, fetched once so the card can keep its own copy. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  const isShot = /^https:\/\/s\.wordpress\.com\/mshots\//.test(url);
  try {
    // Page screenshots take a few seconds to render; the service answers with a placeholder until then.
    for (let attempt = 0; ; attempt++) {
      const { res, body } = await fetchPublic(url, { accept: "image/*", maxBytes: 6_000_000, timeoutMs: 9000 });
      const type = res.headers.get("content-type") ?? "";
      if (!type.startsWith("image/") || type.includes("svg")) throw new FetchError(415, "That isn't a picture we can use.");
      if (body.length >= 6_000_000) throw new FetchError(413, "That picture is too large.");
      if (isShot && isShotPlaceholder(type, body.length)) {
        if (attempt >= 5) throw new FetchError(504, "The page screenshot isn't ready yet.");
        await wait(3000);
        continue;
      }
      return new Response(new Blob([body as BlobPart], { type }), { headers: { "content-type": type, "cache-control": "public, s-maxage=604800, max-age=86400" } });
    }
  } catch (e) {
    return errorJson(e);
  }
}
