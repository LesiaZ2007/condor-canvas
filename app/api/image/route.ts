import { errorJson, fetchPublic, FetchError } from "@/server/fetchPublic";

export const runtime = "nodejs";

/** A link's preview image, fetched once so the card can keep its own copy. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  try {
    const { res, body } = await fetchPublic(url, { accept: "image/*", maxBytes: 6_000_000 });
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/") || type.includes("svg")) throw new FetchError(415, "That isn't a picture we can use.");
    if (body.length >= 6_000_000) throw new FetchError(413, "That picture is too large.");
    return new Response(new Blob([body as BlobPart], { type }), { headers: { "content-type": type, "cache-control": "public, s-maxage=604800, max-age=86400" } });
  } catch (e) {
    return errorJson(e);
  }
}
