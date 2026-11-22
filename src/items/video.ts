export type VideoInfo = { provider: "youtube" | "vimeo"; id: string; start?: number; vertical?: boolean };

export function videoInfo(url: string): VideoInfo | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, "");
  const t = u.searchParams.get("t") ?? u.searchParams.get("start");
  const start = t ? parseInt(t, 10) || undefined : undefined;
  // YouTube ids are exactly 11 letters, digits, - or _; anything else stays an ordinary link.
  const ytId = (s: string | null | undefined) => (s && /^[\w-]{11}$/.test(s) ? s : null);
  if (host === "youtu.be") {
    const id = ytId(u.pathname.slice(1).split("/")[0]);
    return id ? { provider: "youtube", id, start } : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.searchParams.has("v")) {
      const v = ytId(u.searchParams.get("v"));
      return v ? { provider: "youtube", id: v, start } : null;
    }
    const m = /^\/(shorts|embed|live)\/([^/?#]+)/.exec(u.pathname);
    const id = ytId(m?.[2]);
    return m && id ? { provider: "youtube", id, start, ...(m[1] === "shorts" ? { vertical: true } : {}) } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = /(\d{6,})/.exec(u.pathname);
    return m ? { provider: "vimeo", id: m[1] } : null;
  }
  return null;
}

export const thumbUrl = (v: VideoInfo) => (v.provider === "youtube" ? `https://i.ytimg.com/vi/${v.id}/${v.vertical ? "oar2.jpg" : "hq720.jpg"}` : null);

export const embedUrl = (v: VideoInfo) =>
  v.provider === "youtube"
    ? `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&enablejsapi=1${v.start ? `&start=${v.start}` : ""}`
    : `https://player.vimeo.com/video/${v.id}?autoplay=1`;

export const VIDEO_W = 360;
export const VIDEO_BAR = 44;
export const VIDEO_H = Math.round((VIDEO_W * 9) / 16) + VIDEO_BAR;

/** Card size for a video: 16:9, or 9:16 for Shorts, plus the title bar. */
export function videoSize(v: VideoInfo, w = v.vertical ? 240 : VIDEO_W): { w: number; h: number } {
  return { w, h: Math.round(v.vertical ? (w * 16) / 9 : (w * 9) / 16) + VIDEO_BAR };
}
export const fallbackThumb = (v: VideoInfo) => (v.provider === "youtube" ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : null);
