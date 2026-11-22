"use client";
import { useEffect, useRef, useState } from "react";
import type { Board, ThemeId } from "@/model/types";
import { apply, boardStore, useBoardStore } from "@/store/boardStore";
import { themes, themeVars } from "@/theme/themes";
import { setFingerDraw, useToolStore } from "@/canvas/tools";
import { PAPERS } from "@/canvas/grid";

const ORDER: ThemeId[] = ["studio", "clean", "dusk"];

function put(boardId: string, patch: Partial<Board>) {
  const b = boardStore.getState().boards[boardId];
  if (b) apply([{ t: "putBoard", board: { ...b, ...patch } }]);
}

/** Per-board look: theme, grid, and the printed (tilted, hand-drawn) feel. */
export function DisplaySettings({ boardId }: { boardId: string }) {
  const board = useBoardStore((s) => s.boards[boardId]);
  const finger = useToolStore((s) => s.fingerDraw);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key); };
  }, [open]);
  if (!board) return null;
  const t = themes[board.themeId];
  const grid = board.grid ?? t.gridStyle;
  const tilt = board.tilt ?? t.tilt;

  return (
    <div className="pb-display" ref={ref}>
      <button className="pb-display__btn" aria-label="Display" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="4" width="14" height="11" rx="2" /><path d="M7 17.5h6" /><circle cx="8" cy="9" r="1.2" fill="currentColor" stroke="none" /><path d="M10.5 11.5l2-2.5 2 2.5" />
        </svg>
        <span>Display</span>
      </button>
      {open && (
        <div className="pb-display__panel" role="dialog" aria-label="Display settings">
          <span className="pb-section__title">Theme</span>
          <div className="pb-themes" role="radiogroup" aria-label="Theme">
            {ORDER.map((id) => (
              <button key={id} role="radio" aria-checked={board.themeId === id}
                onClick={() => put(boardId, { themeId: id, grid: undefined, tilt: undefined })}>
                <span className="pb-themes__preview" data-theme={id} style={themeVars(id) as React.CSSProperties} aria-hidden="true">
                  <i className="pb-themes__card" /><i className="pb-themes__sticky" /><i className="pb-themes__ink" />
                </span>
                <span>{themes[id].name}</span>
              </button>
            ))}
          </div>
          <span className="pb-section__title">Paper</span>
          <div className="pb-seg pb-seg--paper" role="radiogroup" aria-label="Paper">
            {PAPERS.map(([g, label]) => (
              <button key={g} role="radio" aria-checked={grid === g} onClick={() => put(boardId, { grid: g })}>
                {label}
              </button>
            ))}
          </div>
          <span className="pb-section__title">Finger draws</span>
          <div className="pb-seg" role="radiogroup" aria-label="Finger draws">
            {([["auto", "Auto"], ["on", "Always"], ["off", "Never"]] as const).map(([v, l]) => (
              <button key={v} role="radio" aria-checked={finger === v} onClick={() => setFingerDraw(v)}>{l}</button>
            ))}
          </div>
          <small className="pb-hint">Auto: one finger draws until this device uses a pen; then the pen draws, and fingers pick up and move things or slide the board.</small>
          <small className="pb-hint">Pen side button: hold it while drawing to erase, or tap twice to undo. Hold the pen or highlighter still at the end of a line to straighten it.</small>
          <label className="pb-switch">
            <input type="checkbox" checked={tilt} onChange={(e) => put(boardId, { tilt: e.target.checked })} />
            <span>Printed look</span>
            <small>slightly tilted photos and hand-drawn arrows</small>
          </label>
        </div>
      )}
    </div>
  );
}
