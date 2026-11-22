"use client";
import { useEffect, useRef, useState } from "react";
import { listSnapshots, restoreSnapshot, takeSnapshot } from "@/history/store";
import type { Snapshot } from "@/history/snapshots";
import { showToast } from "./Toast";

const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
function day(t: number, now = Date.now()): string {
  const d = new Date(t), today = new Date(now);
  const yesterday = new Date(now - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}
const summary = (s: Snapshot) => {
  const n = s.items.length, tabs = s.tabs.length;
  return `${n === 1 ? "1 thing" : `${n} things`}${tabs > 1 ? `, ${tabs} tabs` : ""}`;
};

/** Earlier versions of this board, saved as you work; any can be brought back. */
export function HistoryMenu({ boardId }: { boardId: string }) {
  const [open, setOpen] = useState(false);
  const [snaps, setSnaps] = useState<Snapshot[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) { setOpen(false); setConfirm(null); } };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);
  const load = () => listSnapshots(boardId).then(setSnaps).catch(() => setSnaps([]));
  useEffect(() => { if (open) { setMsg(null); void load(); } }, [open, boardId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveNow = async () => {
    const saved = await takeSnapshot(boardId).catch(() => false);
    setMsg(saved ? "Saved this version." : "Nothing has changed since the last version.");
    void load();
  };
  const restore = async (s: Snapshot) => {
    setConfirm(null);
    if (await restoreSnapshot(s.id).catch(() => false)) {
      setOpen(false);
      showToast(`Back to ${day(s.at).toLowerCase() === "today" ? "" : `${day(s.at)}, `}${time(s.at)}.`, true);
    } else setMsg("Couldn’t restore that version.");
  };

  let lastDay = "";
  return (
    <div className="cc-display" ref={ref}>
      <button className="cc-display__btn" aria-label="History" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 10a6.5 6.5 0 1 0 1.9-4.6" /><path d="M3.2 3.6v2.6h2.6" /><path d="M10 6.5V10l2.4 1.6" />
        </svg>
        <span>History</span>
      </button>
      {open && (
        <div className="cc-display__panel cc-history" role="dialog" aria-label="History">
          <p className="cc-export__msg">Versions of this board are saved as you work: every 10 minutes today, then one a day for a month.</p>
          <button className="cc-history__save" onClick={() => void saveNow()}>Save this version now</button>
          {msg && <p className="cc-export__msg" role="status">{msg}</p>}
          {snaps && !snaps.length && <p className="cc-export__msg">No earlier versions yet.</p>}
          {snaps && snaps.length > 0 && (
            <ul className="cc-history__list">
              {snaps.map((s) => {
                const d = day(s.at);
                const head = d !== lastDay ? d : null;
                lastDay = d;
                return (
                  <li key={s.id}>
                    {head && <span className="cc-section__title">{head}</span>}
                    <div className="cc-history__row">
                      <span className="cc-history__time">{time(s.at)}</span>
                      <span className="cc-history__what">{summary(s)}</span>
                      {confirm === s.id ? (
                        <span className="cc-history__confirm">
                          <button className="cc-history__go" onClick={() => void restore(s)}>Restore</button>
                          <button onClick={() => setConfirm(null)}>Cancel</button>
                        </span>
                      ) : (
                        <button onClick={() => setConfirm(s.id)} aria-label={`Restore the version from ${d}, ${time(s.at)}`}>Restore</button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="cc-export__msg">Restoring changes the board on all your synced devices. Undo puts it back.</p>
        </div>
      )}
    </div>
  );
}
