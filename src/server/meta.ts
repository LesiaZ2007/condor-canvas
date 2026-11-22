/** Pure helpers for the link-preview server routes (no network here, so they are easy to test). */

export type PageMeta = { title?: string; site?: string; description?: string; image?: string; icon?: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(s: string): string {
  return s
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();
}
const clip = (s: string | undefined, n: number) => (s ? (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s) : undefined);

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[2] ?? m[3] ?? m[4]) : undefined;
}

function abs(u: string | undefined, base: string): string | undefined {
  if (!u) return undefined;
  try {
    const r = new URL(decode(u), base);
    return r.protocol === "http:" || r.protocol === "https:" ? r.href : undefined;
  } catch { return undefined; }
}

/** Title, site name, description, preview image and icon from a page's <head>. */
export function parseMeta(html: string, pageUrl: string): PageMeta {
  const head = html.slice(0, 300_000);
  const metas = head.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (...keys: string[]) => {
    for (const k of keys) {
      for (const t of metas) {
        const key = (attr(t, "property") ?? attr(t, "name") ?? "").toLowerCase();
        if (key === k) { const c = attr(t, "content"); if (c) return decode(c); }
      }
    }
    return undefined;
  };
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  const icons = (head.match(/<link\b[^>]*>/gi) ?? []).filter((t) => /\bicon\b/i.test(attr(t, "rel") ?? ""));
  const iconHref = icons.map((t) => attr(t, "href")).find(Boolean);
  const out: PageMeta = {
    title: clip(meta("og:title", "twitter:title") ?? (titleTag ? decode(titleTag) : undefined), 200),
    site: clip(meta("og:site_name", "application-name"), 80),
    description: clip(meta("og:description", "description", "twitter:description"), 300),
    image: abs(meta("og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"), pageUrl),
    icon: abs(iconHref ?? "/favicon.ico", pageUrl),
  };
  for (const k of Object.keys(out) as (keyof PageMeta)[]) if (out[k] === undefined) delete out[k];
  return out;
}

/** A free page screenshot (WordPress mShots, no key) for pages without a share picture or that block us. */
export const screenshotUrl = (pageUrl: string) => `https://s.wordpress.com/mshots/v1/${encodeURIComponent(pageUrl)}?w=1200&h=630`;

export function withFallbackImage<T extends PageMeta>(m: T, pageUrl: string): T {
  return m.image ? m : { ...m, image: screenshotUrl(pageUrl) };
}

/** mShots answers with a small "generating…" GIF until the screenshot is ready. */
export const isShotPlaceholder = (contentType: string, bytes: number) => contentType.includes("gif") || bytes < 8000;

/** The provider's official title lookup for video links (their pages bury the title too deep). */
export function oembedFor(url: string): string | null {
  let h: string;
  try { h = new URL(url).hostname.replace(/^(www|m)\./, ""); } catch { return null; }
  const q = encodeURIComponent(url);
  if (h === "youtube.com" || h === "youtu.be") return `https://www.youtube.com/oembed?format=json&url=${q}`;
  if (h === "vimeo.com" || h === "player.vimeo.com") return `https://vimeo.com/api/oembed.json?url=${q}`;
  return null;
}

/** Whether a page lets other sites show it in a frame. */
export function frameableFrom(h: Headers): boolean {
  const xfo = (h.get("x-frame-options") ?? "").toLowerCase();
  if (xfo.includes("deny") || xfo.includes("sameorigin")) return false;
  const csp = h.get("content-security-policy") ?? "";
  const fa = /frame-ancestors\s+([^;]+)/i.exec(csp)?.[1]?.trim();
  if (fa && !fa.split(/\s+/).includes("*")) return false;
  return true;
}

/** Only public http(s) addresses: never localhost, private networks or cloud metadata. */
export function isPublicUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h === "0.0.0.0") return false;
  if (h.includes(":") && (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80"))) return false;
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 100 && b >= 64 && b <= 127)) return false;
  }
  return true;
}
