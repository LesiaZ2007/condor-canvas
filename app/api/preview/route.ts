import { parseMeta, frameableFrom, oembedFor } from "@/server/meta";
import { decodeHtml, errorJson, fetchPublic } from "@/server/fetchPublic";

export const runtime = "nodejs";

/** Title, site, description, preview image, icon and whether the page can be shown in a frame. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  try {
    const oe = oembedFor(url);
    if (oe) {
      const { body } = await fetchPublic(oe, { accept: "application/json", maxBytes: 100_000 });
      const j = JSON.parse(new TextDecoder().decode(body)) as { title?: string; author_name?: string; provider_name?: string };
      return Response.json(
        { title: j.title, site: j.author_name ?? j.provider_name, frameable: false, finalUrl: url },
        { headers: { "cache-control": "public, s-maxage=86400, max-age=3600" } },
      );
    }
    const { res, body, finalUrl } = await fetchPublic(url, { accept: "text/html,application/xhtml+xml", maxBytes: 1_000_000 });
    const type = res.headers.get("content-type") ?? "";
    const meta = type.includes("html") ? parseMeta(decodeHtml(body, res), finalUrl) : {};
    return Response.json(
      { ...meta, frameable: frameableFrom(res.headers), finalUrl },
      { headers: { "cache-control": "public, s-maxage=86400, max-age=3600" } },
    );
  } catch (e) {
    return errorJson(e);
  }
}
