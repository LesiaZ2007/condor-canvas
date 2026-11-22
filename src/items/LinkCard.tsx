"use client";
import { useEffect, useState } from "react";
import { apply, boardStore } from "@/store/boardStore";
import type { LinkItem } from "@/model/types";
import { embedUrl, fallbackThumb, thumbUrl, videoInfo, videoSize, type VideoInfo } from "./video";
import { imageUrl } from "./blobs";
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
const labelClass = (item: LinkItem) => (item.label && item.labelStyle?.font ? `pb-font-${item.labelStyle.font}` : "");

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
  return (
    <div className={`pb-link ${item.snapshotKey ? "pb-link--snap" : ""}`}>
      {item.snapshotKey && <div className="pb-link__snap">{snap && <img src={snap} alt="" draggable={false} />}</div>}
      <div className="pb-link__row">
        <span className="pb-link__mark" aria-hidden="true">{(item.site || site).charAt(0).toUpperCase()}</span>
        <span className="pb-link__text">
          <span className={`pb-link__site ${labelClass(item)}`} style={labelStyle(item)} title={main}>{main}</span>
          <span className="pb-link__path">{pending ? "Getting page details…" : sub}</span>
        </span>
        <button className="pb-link__open" data-no-canvas onPointerDown={(e) => e.stopPropagation()}
          onClick={() => openReader(item.id)}>Open</button>
      </div>
    </div>
  );
}

function VideoCard({ item, video }: { item: LinkItem; video: VideoInfo }) {
  const [playing, setPlaying] = useState(false);
  const [thumb, setThumb] = useState(thumbUrl(video));
  // Cards made before video support (or resized oddly) snap to the video's shape, keeping their width.
  useEffect(() => {
    const want = videoSize(video, item.w);
    if (Math.abs(want.h - item.h) > 2) {
      const cur = boardStore.getState().items[item.id];
      if (cur) apply([{ t: "put", item: { ...cur, h: want.h } }], { undoable: false });
    }
  }, [video, item.w, item.h, item.id]);
  const { site } = splitUrl(item.url);
  return (
    <div className="pb-video">
      <div className="pb-video__frame">
        {playing ? (
          <iframe src={embedUrl(video)} title={item.label || "Video"} allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <>
            {thumb ? <img src={thumb} alt="" draggable={false} loading="lazy"
              onError={() => { const f = fallbackThumb(video); if (f && f !== thumb) setThumb(f); else setThumb(null); }} />
              : <div className="pb-video__blank" />}
            <button className="pb-video__play" aria-label="Play video" data-no-canvas
              onPointerDown={(e) => e.stopPropagation()} onClick={() => setPlaying(true)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
            </button>
          </>
        )}
      </div>
      <div className="pb-video__bar">
        <span className={`pb-video__title ${labelClass(item)}`} style={labelStyle(item)}>{item.label || item.title || (video.provider === "youtube" ? "YouTube video" : "Vimeo video")}</span>
        <span className="pb-video__site">{site}</span>
        {playing ? (
          <button className="pb-link__open" data-no-canvas onPointerDown={(e) => e.stopPropagation()} onClick={() => setPlaying(false)}>Stop</button>
        ) : (
          <a className="pb-link__open" href={item.url} target="_blank" rel="noreferrer noopener" data-no-canvas onPointerDown={(e) => e.stopPropagation()}>Open</a>
        )}
      </div>
    </div>
  );
}
