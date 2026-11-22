"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Item } from "@/model/types";
import { boardStore, setActiveTab } from "@/store/boardStore";
import { getDb, isTabLoaded } from "@/persist/bootstrap";
import { requestFit, setPendingFocus } from "@/canvas/view";
import { selStore } from "@/select/selectTool";
import { setTool } from "@/canvas/tools";
import { searchItems, type ResultKind, type SearchResult, type TabPlace } from "@/search/search";

const KIND: Record<ResultKind, string> = { note: "Note", sticky: "Sticky", link: "Link", video: "Video", image: "Picture", area: "Area", shape: "Shape" };

/** Everything on every board: open tabs from memory (newest), the rest from storage. */
async function allItems(): Promise<Item[]> {
  const s = boardStore.getState();
  const mem = Object.values(s.items).filter((i) => isTabLoaded(i.tabId));
  const db = getDb();
  const stored = db ? ((await db.getAll("items")) as Item[]).filter((i) => !isTabLoaded(i.tabId)) : [];
  return [...mem, ...stored];
}

/** Find anything on any board and jump to it. */
export function SearchButton({ boardId }: { boardId: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <div className="pb-display">
        <button className="pb-display__btn" aria-label="Search" title="Search (Ctrl+K)" onClick={() => setOpen(true)}>
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5" /><path d="m12.5 12.5 4 4" />
          </svg>
          <span>Search</span>
        </button>
      </div>
      {open && <SearchPanel boardId={boardId} onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchPanel({ boardId, onClose }: { boardId: string; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [at, setAt] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => { void allItems().then(setItems); }, []);

  const where = useMemo<TabPlace>(() => {
    const s = boardStore.getState();
    return Object.fromEntries(Object.values(s.tabs).filter((t) => s.boards[t.boardId]).map((t) => [t.id, { boardId: t.boardId, tabName: t.name }]));
  }, []);
  const results = useMemo(() => (items ? searchItems(q, items, where) : []), [q, items, where]);
  useEffect(() => setAt(0), [q]);
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${at}"]`)?.scrollIntoView({ block: "nearest" }); }, [at]);

  const go = (r: SearchResult) => {
    const s = boardStore.getState();
    const it = items?.find((i) => i.id === r.itemId);
    if (!it) return;
    const pad = Math.max(it.w, it.h) * 0.6 + 60;
    const rect = { x: it.x - pad, y: it.y - pad, w: it.w + pad * 2, h: it.h + pad * 2 };
    setTool("select");
    onClose();
    if (r.tabId === s.activeTabId && r.boardId === boardId) {
      requestFit(rect);
      selStore.setState({ sel: { itemIds: [r.itemId], strokeRefs: [] }, panel: null });
      return;
    }
    setPendingFocus({ tabId: r.tabId, rect, itemId: r.itemId });
    setActiveTab(r.tabId);
    if (r.boardId !== boardId) router.push(`/b/${r.boardId}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(results.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" && results[at]) { e.preventDefault(); go(results[at]); }
  };

  const boards = boardStore.getState().boards;
  return (
    <div className="pb-search" data-no-canvas onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pb-search__box" role="dialog" aria-label="Search all boards">
        <div className="pb-search__field">
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5" /><path d="m12.5 12.5 4 4" />
          </svg>
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Search notes, links, labels, areas…" aria-label="Search all boards"
            role="combobox" aria-expanded={results.length > 0} aria-controls="pb-search-results" />
          <button className="pb-search__close" onClick={onClose} aria-label="Close search">Close</button>
        </div>
        {q.trim() && (
          <ul className="pb-search__results" id="pb-search-results" role="listbox" ref={listRef}>
            {!items && <li className="pb-search__empty">Looking…</li>}
            {items && results.length === 0 && <li className="pb-search__empty">Nothing matches “{q.trim()}”.</li>}
            {results.map((r, i) => (
              <li key={r.itemId} data-i={i} role="option" aria-selected={i === at}
                onPointerEnter={() => setAt(i)} onClick={() => go(r)}>
                <span className="pb-search__kind">{KIND[r.kind]}</span>
                <span className="pb-search__text">
                  <span className="pb-search__title">{r.title}</span>
                  {r.snippet && <span className="pb-search__snippet">{r.snippet}</span>}
                </span>
                <span className="pb-search__where">{r.boardId === boardId ? r.tabName : `${boards[r.boardId]?.name ?? ""} / ${r.tabName}`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
