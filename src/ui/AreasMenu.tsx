"use client";
import { useEffect, useRef, useState } from "react";
import { useBoardStore } from "@/store/boardStore";
import { areasOf } from "@/items/areas";
import { requestFit } from "@/canvas/view";
import { selStore } from "@/select/selectTool";
import { setTool } from "@/canvas/tools";

/** The tab's named areas; picking one moves the view to it. */
export function AreasMenu() {
  const tabId = useBoardStore((s) => s.activeTabId);
  const items = useBoardStore((s) => s.items);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);
  const areas = tabId ? areasOf(tabId, items) : [];
  return (
    <div className="cc-display" ref={ref}>
      <button className="cc-display__btn" aria-label="Areas" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M3 7V5a1 1 0 0 1 1-1h3M13 4h3a1 1 0 0 1 1 1v2M17 13v2a1 1 0 0 1-1 1h-3M7 16H4a1 1 0 0 1-1-1v-2" />
        </svg>
        <span>Areas</span>
      </button>
      {open && (
        <div className="cc-menu cc-areas-menu" role="menu">
          {areas.length === 0 ? (
            <p className="cc-areas-menu__empty">No areas on this tab yet. Draw one with Shape → Named area.</p>
          ) : areas.map((a) => (
            <button key={a.id} role="menuitem" onClick={() => {
              requestFit(a);
              setTool("select");
              selStore.setState({ sel: { itemIds: [a.id], strokeRefs: [] }, panel: null });
              setOpen(false);
            }}>
              <span className="cc-areas-menu__dot" style={{ background: a.color && a.color !== "auto" ? a.color : "var(--cc-muted)" }} />
              <span>{a.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
