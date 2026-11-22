"use client";
import { useEffect, useRef, useState } from "react";
import { apply, boardStore } from "@/store/boardStore";
import type { LinkItem } from "@/model/types";
import { embedUrl, fallbackThumb, thumbUrl, videoInfo, videoSize, VIDEO_BAR, type VideoInfo } from "./video";
import { addMoment, formatTime, parseTime, removeMoment, videoCardHeight } from "./moments";
import { imageUrl } from "./blobs";
import { enrichLink } from "./linkPreview";
import { linkDeps } from "./linkPreviewDeps";
import { openReader } from "@/ui/ReaderPanel";

export function splitUrl(url: string): { site: string; rest: string } {
  try {
    const u = new URL(url);
    const rest = decodeURIComponent(u.pathname + u.search).replace(/\/$/, "");
    return { site: u.hostname.replace(/^(www|m)\./, ""), rest: rest || "" };
  } catch {
    return { site: url, rest: "" };
  }
}

function labelStyle(item: LinkItem) {
  const s = item.labelStyle;
  if (!item.label || !s) return undefined;
  return { fontSize: s.size, color: s.color && s.color !== "auto" ? s.color : undefined, background: s.bg, padding: s.bg ? "1px 6px" : undefined, borderRadius: s.bg ? 5 : undefined };
}
const labelClass = (item: LinkItem) => (item.label && item.labelStyle?.font ? `cc-font-${item.labelStyle.font}` : "");

/**
 * A link card: the page's own picture (kept on this device) on top, then its title — or your label,
 * which always wins — and the site. "Open" shows the page in the side panel.
 */
export function LinkCard({ item }: { item: LinkItem }) {
  const video = videoInfo(item.url);
  const [snap, setSnap] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    if (item.snapshotKey) imageUrl(item.snapshotKey).then((u) => { if (on) setSnap(u); });
    return () => { on = false; };
  }, [item.snapshotKey]);
  if (video) return <VideoCard item={item} video={video} />;
  const { site, rest } = splitUrl(item.url);
  const main = item.label || item.title || site;
  const sub = item.label || item.title ? item.site || site : rest || item.url;
  const pending = !item.fetchedAt && (item.previewTries ?? 0) < 3;
  const failed = !item.fetchedAt && !pending;
  return (
    <div className={`cc-link ${item.snapshotKey ? "cc-link--snap" : ""}`}>
      {item.snapshotKey && <div className="cc-link__snap">{snap && <img src={snap} alt="" draggable={false} />}</div>}
      <div className="cc-link__row">
        <span className="cc-link__mark" aria-hidden="true">{(item.site || site).charAt(0).toUpperCase()}</span>
        <span className="cc-link__text">
          <span className={`cc-link__site ${labelClass(item)}`} style={labelStyle(item)} title={main}>{main}</span>
          <span className="cc-link__path">{pending ? "Getting page details…" : failed ? "Couldn’t get the page details" : sub}</span>
        </span>
        {failed && (
          <button className="cc-link__open" data-no-canvas onPointerDown={(e) => e.stopPropagation()}
            onClick={() => { apply([{ t: "put", item: { ...item, previewTries: 0 } }], { undoable: false }); void enrichLink(item.id, linkDeps); }}>Try again</button>
        )}
        <button className="cc-link__open" data-no-canvas onPointerDown={(e) => e.stopPropagation()}
          onClick={() => openReader(item.id)}>Open</button>
      </div>
    </div>
  );
}

const YT_ORIGINS = ["https://www.youtube-nocookie.com", "https://www.youtube.com"];

/**
 * A playable video card with timestamped notes ("moments"). While playing, the player reports its
 * time so "Moment" can capture it; tapping a moment jumps there.
 */
function VideoCard({ item, video }: { item: LinkItem; video: VideoInfo }) {
  const [playing, setPlaying] = useState(false);
  const [startAt, setStartAt] = useState<number | undefined>(video.start);
  const [thumb, setThumb] = useState(thumbUrl(video));
  const [adding, setAdding] = useState<{ time: string; text: string } | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const now = useRef(0);

  // Keep the card the video's shape (plus moment rows), keeping its width.
  useEffect(() => {
    const want = videoCardHeight(item);
    if (Math.abs(want - item.h) > 2) {
      const cur = boardStore.getState().items[item.id];
      if (cur) apply([{ t: "put", item: { ...cur, h: want } }], { undoable: false });
    }
  }, [item]);

  // Listen to the player for its current time.
  useEffect(() => {
    if (!playing) return;
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      let d: unknown = e.data;
      if (typeof d === "string") { try { d = JSON.parse(d); } catch { return; } }
      const m = d as { event?: string; info?: { currentTime?: number }; data?: { seconds?: number } };
      if (m.info?.currentTime !== undefined) now.current = m.info.currentTime;
      if (m.event === "timeupdate" && m.data?.seconds !== undefined) now.current = m.data.seconds;
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [playing]);

  const post = (msg: object) => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    if (video.provider === "youtube") for (const o of YT_ORIGINS) w.postMessage(JSON.stringify(msg), o);
    else w.postMessage(JSON.stringify(msg), "https://player.vimeo.com");
  };
  const onLoad = () => {
    if (video.provider === "youtube") post({ event: "listening", id: item.id, channel: "widget" });
    else post({ method: "addEventListener", value: "timeupdate" });
  };
  const jump = (t: number) => {
    if (!playing) { setStartAt(t); setPlaying(true); return; }
    if (video.provider === "youtube") { post({ event: "command", func: "seekTo", args: [t, true] }); post({ event: "command", func: "playVideo", args: [] }); }
    else { post({ method: "setCurrentTime", value: t }); post({ method: "play" }); }
    now.current = t;
  };
  const save = () => {
    if (!adding) return;
    const t = parseTime(adding.time);
    if (t === null || !adding.text.trim()) return;
    const cur = boardStore.getState().items[item.id];
    if (cur?.kind === "link") apply([{ t: "put", item: addMoment(cur, t, adding.text) }]);
    setAdding(null);
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const frameH = videoSize(video, item.w).h - VIDEO_BAR;
  const { site } = splitUrl(item.url);
  const src = embedUrl({ ...video, start: startAt });
  return (
    <div className="cc-video">
      <div className="cc-video__frame" style={{ height: frameH, flex: "none" }}>
        {playing ? (
          <iframe ref={frame} key={src} src={src} onLoad={onLoad} title={item.label || "Video"}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <>
            {thumb ? <img src={thumb} alt="" draggable={false} loading="lazy"
              onError={() => { const f = fallbackThumb(video); if (f && f !== thumb) setThumb(f); else setThumb(null); }} />
              : <div className="cc-video__blank" />}
            <button className="cc-video__play" aria-label="Play video" data-no-canvas onPointerDown={stop} onClick={() => setPlaying(true)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
            </button>
          </>
        )}
      </div>
      <div className="cc-video__bar">
        <span className={`cc-video__title ${labelClass(item)}`} style={labelStyle(item)}>{item.label || item.title || (video.provider === "youtube" ? "YouTube video" : "Vimeo video")}</span>
        <span className="cc-video__site">{item.site || site}</span>
        <button className="cc-link__open" data-no-canvas onPointerDown={stop}
          onClick={() => setAdding({ time: formatTime(playing ? now.current : startAt ?? 0), text: "" })}>Moment</button>
        {playing && <button className="cc-link__open" data-no-canvas onPointerDown={stop} onClick={() => setPlaying(false)}>Stop</button>}
      </div>
      {adding && (
        <form className="cc-moment-form" data-no-canvas onPointerDown={stop} onKeyDown={stop}
          onSubmit={(e) => { e.preventDefault(); save(); }}>
          <input aria-label="Time" className="cc-moment-form__time" value={adding.time} onChange={(e) => setAdding({ ...adding, time: e.target.value })} />
          <input aria-label="Note for this moment" autoFocus placeholder="What happens here?" value={adding.text}
            onChange={(e) => setAdding({ ...adding, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setAdding(null); }} />
          <button type="submit" className="cc-mini">Add</button>
        </form>
      )}
      {!!item.moments?.length && (
        <ul className="cc-moments">
          {item.moments.map((m) => (
            <li key={m.id}>
              <button className="cc-moments__t" data-no-canvas onPointerDown={stop} onClick={() => jump(m.t)} aria-label={`Play from ${formatTime(m.t)}`}>{formatTime(m.t)}</button>
              <span className="cc-moments__text" title={m.text}>{m.text}</span>
              <button className="cc-moments__x" data-no-canvas onPointerDown={stop} aria-label={`Remove moment at ${formatTime(m.t)}`}
                onClick={() => { const cur = boardStore.getState().items[item.id]; if (cur?.kind === "link") apply([{ t: "put", item: removeMoment(cur, m.id) }]); }}>×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
