import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";
import { decodeHtml, errorJson, fetchPublic } from "@/server/fetchPublic";

export const runtime = "nodejs";

/** The main text and pictures of an article, for pages that can't be shown directly. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  try {
    const { res, body, finalUrl } = await fetchPublic(url, { accept: "text/html,application/xhtml+xml", maxBytes: 3_000_000, timeoutMs: 9000 });
    const { document } = parseHTML(decodeHtml(body, res));
    const article = new Readability(document as unknown as Document, { keepClasses: false }).parse();
    if (!article?.content) return Response.json({ error: "Couldn't find the article text on this page." }, { status: 422 });
    return Response.json(
      { title: article.title, byline: article.byline, site: article.siteName, content: article.content, finalUrl },
      { headers: { "cache-control": "public, s-maxage=86400, max-age=3600" } },
    );
  } catch (e) {
    return errorJson(e);
  }
}
