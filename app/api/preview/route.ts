import { parseMeta, frameableFrom, oembedFor, screenshotUrl, withFallbackImage, isPublicUrl } from "@/server/meta";
import { decodeHtml, errorJson, fetchPublic } from "@/server/fetchPublic";

export const runtime = "nodejs";

const CACHE = { "cache-control": "public, s-maxage=86400, max-age=3600" };

/** Title, site, description, preview image, icon and whether the page can be shown in a frame. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  if (!isPublicUrl(url)) return Response.json({ error: "That address isn't a public web page." }, { status: 400 });
  try {
    const oe = oembedFor(url);
    if (oe) {
      const { body } = await fetchPublic(oe, { accept: "application/json", maxBytes: 100_000 });
      const j = JSON.parse(new TextDecoder().decode(body)) as { title?: string; author_name?: string; provider_name?: string };
      return Response.json({ title: j.title, site: j.author_name ?? j.provider_name, frameable: false, finalUrl: url }, { headers: CACHE });
    }
    const { res, body, finalUrl } = await fetchPublic(url, { accept: "text/html,application/xhtml+xml", maxBytes: 1_000_000 });
    const type = res.headers.get("content-type") ?? "";
    const meta = withFallbackImage(type.includes("html") ? parseMeta(decodeHtml(body, res), finalUrl) : {}, finalUrl);
    return Response.json({ ...meta, frameable: frameableFrom(res.headers), finalUrl }, { headers: CACHE });
  } catch (e) {
    // The site blocked us or didn't answer: still offer a screenshot of the page.
    if (e instanceof Error && !/public web page/.test(e.message)) {
      return Response.json({ image: screenshotUrl(url), frameable: false, finalUrl: url, blocked: true }, { headers: { "cache-control": "public, s-maxage=3600" } });
    }
    return errorJson(e);
  }
}
