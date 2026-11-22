"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { Rect } from "@/model/types";
import { boardStore, itemsForTab, useBoardStore } from "@/store/boardStore";
import { areasOf } from "@/items/areas";
import { boundsOf, EXPORT_PAD } from "@/items/exportPlan";
import { currentViewRect } from "@/canvas/view";
import { selStore, selectionBounds, isEmpty } from "@/select/selectTool";
import { exportRect, type ExportFormat } from "./exporter";
import { downloadBackup } from "@/persist/backupFile";

type Source = { key: string; label: string; rect: () => Rect | null };

/** Save part of the board as a picture or PDF, or print it. */
export function ExportMenu({ boardId }: { boardId: string }) {
  const tabId = useBoardStore((s) => s.activeTabId);
  const items = useBoardStore((s) => s.items);
  const sel = useStore(selStore, (s) => s.sel);
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("tab");
  const [format, setFormat] = useState<ExportFormat>("png");
  const [sharp, setSharp] = useState(2);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);

  const sources: Source[] = [
    { key: "tab", label: "Whole tab", rect: () => (tabId ? boundsOf(itemsForTab(tabId).filter((i) => i.kind !== "arrow")) : null) },
    { key: "view", label: "What's on screen", rect: () => currentViewRect() },
    ...(!isEmpty(sel) ? [{ key: "sel", label: "Selection", rect: () => { const b = selectionBounds(sel, items); return b && { x: b.x - EXPORT_PAD / 2, y: b.y - EXPORT_PAD / 2, w: b.w + EXPORT_PAD, h: b.h + EXPORT_PAD }; } }] : []),
    ...(tabId ? areasOf(tabId, items).map((a) => ({ key: a.id, label: a.name, rect: () => ({ x: a.x - 12, y: a.y - 40, w: a.w + 24, h: a.h + 52 }) })) : []),
  ];
  const current = sources.find((s) => s.key === source) ?? sources[0];

  const go = async () => {
    const rect = current.rect();
    if (!rect || rect.w < 4 || rect.h < 4) { setBusy("There's nothing to export here yet."); return; }
    setBusy(format === "print" ? "Preparing to print…" : "Exporting…");
    try {
      const board = boardStore.getState().boards[boardId];
      const tab = tabId ? boardStore.getState().tabs[tabId] : undefined;
      await exportRect(rect, format, sharp, [board?.name, current.key === "tab" ? tab?.name : current.label].filter(Boolean).join(" "));
      setBusy(null);
      if (format !== "print") setOpen(false);
    } catch {
      setBusy("Couldn't export that. Try a smaller area or standard quality.");
    }
  };

  return (
    <div className="cc-display" ref={ref}>
      <button className="cc-display__btn" aria-label="Export" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 3v9M6.5 8.5 10 12l3.5-3.5" /><path d="M4 13.5V16h12v-2.5" />
        </svg>
        <span>Export</span>
      </button>
      {open && (
        <div className="cc-display__panel" role="dialog" aria-label="Export">
          <span className="cc-section__title">What</span>
          <div className="cc-export__sources" role="radiogroup" aria-label="What to export">
            {sources.map((s) => (
              <button key={s.key} role="radio" aria-checked={current.key === s.key} onClick={() => setSource(s.key)}>{s.label}</button>
            ))}
          </div>
          <span className="cc-section__title">How</span>
          <div className="cc-seg" role="radiogroup" aria-label="Format">
            {([["png", "Picture"], ["pdf", "PDF"], ["print", "Print"]] as const).map(([v, l]) => (
              <button key={v} role="radio" aria-checked={format === v} onClick={() => setFormat(v)}>{l}</button>
            ))}
          </div>
          <div className="cc-seg" role="radiogroup" aria-label="Quality">
            {([[1, "Standard"], [2, "Sharp"], [3, "Extra sharp"]] as const).map(([v, l]) => (
              <button key={v} role="radio" aria-checked={sharp === v} onClick={() => setSharp(v)}>{l}</button>
            ))}
          </div>
          <button className="cc-inbox__all" disabled={!!busy && busy.endsWith("…")} onClick={() => void go()}>
            {format === "print" ? "Print" : format === "pdf" ? "Save PDF" : "Save picture"}
          </button>
          {busy && <p className="cc-export__msg" role="status">{busy}</p>}
          <span className="cc-section__title">Backup</span>
          <button className="cc-export__backup" onClick={() => { setBusy("Saving backup…"); downloadBackup(boardId).then(() => setBusy(null), () => setBusy("Couldn’t save the backup.")); }}>
            Download a backup of this board
          </button>
          <p className="cc-export__msg">One file with every tab and picture. Open it from the home page to restore.</p>
        </div>
      )}
    </div>
  );
}
