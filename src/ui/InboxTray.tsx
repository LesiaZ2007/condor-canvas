"use client";
import { useEffect, useRef, useState } from "react";
import type { InboxEntry } from "@/model/types";
import { apply, boardStore, useBoardStore } from "@/store/boardStore";
import { removeFromInbox } from "@/items/inbox";
import { placeLinksAndText } from "@/input/paste";
import { enrichLink } from "@/items/linkPreview";
import { linkDeps } from "@/items/linkPreviewDeps";
import { addImages, browserDeps } from "@/items/images";
import { getBlob } from "@/persist/db";
import { getDb } from "@/persist/bootstrap";
import { putImageBlob } from "@/items/blobs";
import { viewCenter } from "@/canvas/view";
import { splitUrl } from "@/items/LinkCard";

async function place(boardId: string, tabId: string, e: InboxEntry, offset: number): Promise<void> {
  const at = { x: viewCenter().x - 150 + offset, y: viewCenter().y - 60 + offset };
  if (e.kind === "image" && e.blobKey) {
    const db = getDb();
    const blob = db ? await getBlob(db, e.blobKey) : undefined;
    if (blob) await addImages(tabId, [blob], at, browserDeps(putImageBlob));
  } else if (e.kind === "link" && e.url) {
    const ids = placeLinksAndText(tabId, [{ kind: "link", url: e.url }, ...(e.note ? [{ kind: "text" as const, text: e.note }] : [])], at);
    void enrichLink(ids[0], linkDeps);
  } else if (e.kind === "text" && e.text) {
    placeLinksAndText(tabId, [{ kind: "text", text: e.text }], at);
  }
  const b = boardStore.getState().boards[boardId];
  if (b) apply([{ t: "putBoard", board: removeFromInbox(b, e.id) }]);
}

function bookmarklet(origin: string) {
  return `javascript:(()=>{location.href='${origin}/share?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title)})()`;
}

const NONE: InboxEntry[] = [];

/** Things shared to this board (phone share sheet, laptop bookmark) waiting to be placed. */
export function InboxTray({ boardId }: { boardId: string }) {
  const inbox = useBoardStore((s) => s.boards[boardId]?.inbox) ?? NONE;
  const tabId = useBoardStore((s) => s.activeTabId);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const bm = useRef<HTMLAnchorElement>(null);

  // Remember this board for shares, and open the tray when we arrive from a share.
  useEffect(() => {
    try { localStorage.setItem("cc-last-board", boardId); } catch { /* ignore */ }
    const q = new URLSearchParams(location.search);
    if (q.get("inbox") === "1") { setOpen(true); history.replaceState(null, "", location.pathname); }
  }, [boardId]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);
  // React won't render javascript: links, so the bookmark's address is set directly.
  useEffect(() => { bm.current?.setAttribute("href", bookmarklet(location.origin)); }, [open]);

  const placeAll = async () => {
    if (!tabId) return;
    let i = 0;
    for (const e of [...inbox]) await place(boardId, tabId, e, (i++ % 6) * 36);
    setOpen(false);
  };

  return (
    <div className="cc-display" ref={ref}>
      <button className="cc-display__btn" aria-expanded={open} aria-label={`Inbox, ${inbox.length} waiting`} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          <path d="M3 11.5 5 4.5h10l2 7v4H3z" /><path d="M3 11.5h4l1 2h4l1-2h4" />
        </svg>
        <span>Inbox</span>
        {inbox.length > 0 && <b className="cc-badge">{inbox.length}</b>}
      </button>
      {open && (
        <div className="cc-display__panel cc-inbox" role="dialog" aria-label="Inbox">
          {inbox.length === 0 ? (
            <p className="cc-inbox__empty">Nothing waiting. Share links or photos to Condor Canvas from your phone, or use the bookmark below on your laptop.</p>
          ) : (
            <>
              <ul className="cc-inbox__list">
                {inbox.map((e) => (
                  <li key={e.id}>
                    <span className="cc-inbox__kind" aria-hidden="true">{e.kind === "image" ? "▣" : e.kind === "link" ? "↗" : "¶"}</span>
                    <span className="cc-inbox__text">
                      <strong>{e.kind === "image" ? "Picture" : e.kind === "link" ? (e.title || splitUrl(e.url ?? "").site) : (e.text ?? "").slice(0, 80)}</strong>
                      {e.kind === "link" && <small>{splitUrl(e.url ?? "").site}</small>}
                    </span>
                    <button className="cc-mini" onClick={() => tabId && void place(boardId, tabId, e, 0)}>Place</button>
                    <button className="cc-inbox__x" aria-label="Remove from inbox"
                      onClick={() => { const b = boardStore.getState().boards[boardId]; if (b) apply([{ t: "putBoard", board: removeFromInbox(b, e.id) }]); }}>×</button>
                  </li>
                ))}
              </ul>
              <button className="cc-inbox__all" onClick={() => void placeAll()}>Place all on this tab</button>
            </>
          )}
          <div className="cc-inbox__bm">
            <span className="cc-section__title">On your laptop</span>
            <p>Drag this to your bookmarks bar, then click it on any page to send it here:</p>
            {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
            <a ref={bm} className="cc-inbox__bmlink" onClick={(ev) => ev.preventDefault()}>Add to Condor Canvas</a>
          </div>
        </div>
      )}
    </div>
  );
}
