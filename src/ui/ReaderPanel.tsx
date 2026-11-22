"use client";
import { useEffect, useState } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { LinkItem } from "@/model/types";
import { useBoardStore } from "@/store/boardStore";
import { splitUrl } from "@/items/LinkCard";

const readerStore = createStore<{ id: string | null }>(() => ({ id: null }));
export const openReader = (id: string) => readerStore.setState({ id });
const close = () => readerStore.setState({ id: null });

type Article = { title?: string; byline?: string; site?: string; content: string; finalUrl: string };
const cache = new Map<string, Article | { error: string }>();

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The article as a self-contained page: no scripts can run in it, links open in a new tab. */
function articleDoc(a: Article, dark: boolean) {
  const fg = dark ? "#eef2f8" : "#2e2a26", bg = dark ? "#2f3a4c" : "#ffffff", muted = dark ? "#a7b5ca" : "#857b70", link = dark ? "#93deff" : "#24407a";
  return `<!doctype html><html><head><meta charset="utf-8"><base href="${esc(a.finalUrl)}" target="_blank">
<style>
html{background:${bg}}body{font:17px/1.65 "IBM Plex Sans",system-ui,sans-serif;color:${fg};max-width:64ch;margin:0 auto;padding:28px 22px 60px}
h1{font:500 28px/1.2 "IBM Plex Serif",Georgia,serif;margin:0 0 6px}h2,h3{font-family:"IBM Plex Serif",Georgia,serif;font-weight:500;line-height:1.25}
.by{color:${muted};font-size:14px;margin:0 0 22px}img,video,figure{max-width:100%;height:auto}figure{margin:18px 0}figcaption{color:${muted};font-size:14px}
a{color:${link}}pre{white-space:pre-wrap;overflow-wrap:anywhere}table{border-collapse:collapse;max-width:100%;display:block;overflow-x:auto}
blockquote{margin:16px 0;padding-left:14px;border-left:3px solid ${muted}}
</style></head><body><h1>${esc(a.title ?? "")}</h1>${a.byline || a.site ? `<p class="by">${esc([a.byline, a.site].filter(Boolean).join(", "))}</p>` : ""}${a.content}</body></html>`;
}

/** Shows a link's page beside the board: the live page when the site allows it, otherwise a clean reader view. */
export function ReaderPanel({ dark }: { dark: boolean }) {
  const id = useStore(readerStore, (s) => s.id);
  const item = useBoardStore((s) => (id ? s.items[id] : undefined)) as LinkItem | undefined;
  const [mode, setMode] = useState<"page" | "reader">("page");
  const [article, setArticle] = useState<Article | { error: string } | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => { try { const w = Number(localStorage.getItem("cc-reader-w")); if (w) setWidth(w); } catch { /* ignore */ } }, []);
  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setWidth(Math.min(window.innerWidth * 0.92, Math.max(320, window.innerWidth - ev.clientX)));
    const up = () => {
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up);
      setWidth((w) => { try { if (w) localStorage.setItem("cc-reader-w", String(Math.round(w))); } catch { /* ignore */ } return w; });
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
  };

  useEffect(() => { if (item) setMode(item.frameable === false ? "reader" : "page"); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!item || mode !== "reader") return;
    const hit = cache.get(item.url);
    if (hit) { setArticle(hit); return; }
    setArticle(null);
    let on = true;
    fetch(`/api/reader?url=${encodeURIComponent(item.url)}`)
      .then(async (r) => (r.ok ? r.json() : { error: (await r.json().catch(() => ({}))).error ?? "Couldn’t load this page." }))
      .catch(() => ({ error: navigator.onLine ? "Couldn’t load this page." : "You’re offline. Open it again when you’re back online." }))
      .then((a) => { cache.set(item.url, a); if (on) setArticle(a); });
    return () => { on = false; };
  }, [item, mode]);
  useEffect(() => {
    if (!id) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [id]);

  if (!item) return null;
  const { site } = splitUrl(item.url);
  const title = item.label || item.title || site;
  return (
    <aside className="cc-reader" data-no-canvas role="complementary" aria-label="Page viewer" style={width ? { width } : undefined}>
      <div className="cc-reader__grip" role="separator" aria-orientation="vertical" aria-label="Drag to resize" title="Drag to resize" onPointerDown={startResize} />
      <header className="cc-reader__head">
        <div className="cc-reader__title">
          <strong title={title}>{title}</strong>
          <span>{item.site || site}</span>
        </div>
        <button className="cc-reader__close" aria-label="Close" onClick={close}>
          <svg viewBox="0 0 16 16" width="14" height="14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </header>
      <div className="cc-reader__bar">
        <div className="cc-seg" role="radiogroup" aria-label="View">
          <button role="radio" aria-checked={mode === "page"} disabled={item.frameable === false}
            title={item.frameable === false ? "This site doesn’t allow being shown inside other apps" : undefined}
            onClick={() => setMode("page")}>Page</button>
          <button role="radio" aria-checked={mode === "reader"} onClick={() => setMode("reader")}>Reader</button>
        </div>
        <a className="cc-mini" href={item.url} target="_blank" rel="noreferrer noopener">Open in browser</a>
      </div>
      <div className="cc-reader__body">
        {mode === "page" ? (
          <>
          <p className="cc-reader__hint">Page blank? Some sites refuse to show inside other apps. Try <button onClick={() => setMode("reader")}>Reader</button> or Open in browser.</p>
          <iframe key={item.url} src={item.url} title={title} referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms" />
          </>
        ) : article === null ? (
          <p className="cc-reader__msg">Loading the article…</p>
        ) : "error" in article ? (
          <div className="cc-reader__msg">
            <p>{article.error}</p>
            <a className="cc-mini" href={item.url} target="_blank" rel="noreferrer noopener">Open in browser</a>
          </div>
        ) : (
          <iframe key={`r-${item.url}`} srcDoc={articleDoc(article, dark)} title={`${title} (reader)`}
            sandbox="allow-popups allow-popups-to-escape-sandbox" />
        )}
      </div>
    </aside>
  );
}
