import { parseMeta, frameableFrom } from "@/server/meta";
import { decodeHtml, errorJson, fetchPublic } from "@/server/fetchPublic";

export const runtime = "nodejs";

/** Title, site, description, preview image, icon and whether the page can be shown in a frame. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  try {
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
