"use client";
import { restoreBackup } from "@/persist/backupFile";
import { BackupError } from "@/persist/backup";
import { SyncButton } from "./SyncPanel";
import { MoveCard } from "./MoveCard";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBoard, useBoardStore } from "@/store/boardStore";
import { initApp } from "@/persist/bootstrap";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { CondorMark, IconPlus } from "./icons";
import { timeAgo, tiltFor } from "./format";

export function BoardList() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const boards = useBoardStore((s) => s.boards);
  const tabs = useBoardStore((s) => s.tabs);
  useEffect(() => { initApp().then(() => setReady(true)); }, []);

  const list = Object.values(boards).sort((a, b) => b.updatedAt - a.updatedAt);
  // after the saved boards have loaded: loading replaces the board list, which would drop a board made before it
  const make = () => void initApp().then(() => { const b = createBoard("Untitled board"); router.push(`/b/${b.id}`); });
  const fileRef = useRef<HTMLInputElement>(null);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const restore = async (file: File | undefined) => {
    if (!file) return;
    setRestoreMsg("Opening backup…");
    try { const id = await restoreBackup(file); setRestoreMsg(null); router.push(`/b/${id}`); }
    catch (e) { setRestoreMsg(e instanceof BackupError ? e.message : "Couldn’t open that backup."); }
  };

  return (
    <ThemeProvider themeId="studio" className="cc-home">
      <header className="cc-home__head">
        <CondorMark size={28} />
        <h1>Condor Canvas</h1>
        <a
          href="https://lastivka.dev/guide/condor/"
          rel="noopener"
          style={{ fontSize: 13, color: "var(--cc-muted)", textDecoration: "none", marginLeft: 4 }}
        >
          Field guide ↗
        </a>
        <SyncButton />
      </header>
      <MoveCard />
      {ready && list.length === 0 && (
        <p className="cc-home__empty">Start a board for the project you’re collecting things for.</p>
      )}
      {restoreMsg && <p className="cc-home__empty" role="status">{restoreMsg}</p>}
      <ul className="cc-sheets">
        <li>
          <button className="cc-sheet cc-sheet--new" onClick={make}>
            <IconPlus />
            <span>New board</span>
          </button>
        </li>
        <li>
          <a href="/demo" className="cc-sheet cc-sheet--new cc-sheet--restore" style={{ textDecoration: "none" }}>
            <svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="6 4 16 10 6 16 6 4" /></svg>
            <span>Try demo board</span>
          </a>
        </li>
        <li>
          <button className="cc-sheet cc-sheet--new cc-sheet--restore" onClick={() => fileRef.current?.click()}>
            <svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13V4M6.5 7.5 10 4l3.5 3.5" /><path d="M4 13.5V16h12v-2.5" /></svg>
            <span>Open a backup</span>
          </button>
          <input ref={fileRef} type="file" accept=".condor,.puffin,application/json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} />
        </li>
        {list.map((b) => (
          <li key={b.id}>
            <button className={`cc-sheet ${b.tabOrder.length > 1 ? "cc-sheet--stack" : ""}`}
              style={{ rotate: `${tiltFor(b.id, 1.4)}deg` }} onClick={() => router.push(`/b/${b.id}`)}>
              <span className="cc-sheet__tabs" aria-hidden="true">
                {b.tabOrder.slice(0, 5).map((t) => <span key={t}>{tabs[t]?.name}</span>)}
              </span>
              <span className="cc-sheet__name">{b.name}</span>
              <span className="cc-sheet__meta">
                {b.tabOrder.length} {b.tabOrder.length === 1 ? "tab" : "tabs"}, edited {timeAgo(b.updatedAt)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </ThemeProvider>
  );
}
