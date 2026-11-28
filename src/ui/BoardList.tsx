"use client";
import { restoreBackup } from "@/persist/backupFile";
import { BackupError } from "@/persist/backup";
import { SyncButton } from "./SyncPanel";
import { MoveCard } from "./MoveCard";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBoard, deleteBoard, useBoardStore } from "@/store/boardStore";
import { initApp } from "@/persist/bootstrap";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { themes } from "@/theme/themes";
import { BOARD_TEMPLATES, createBoardFromTemplate, type BoardTemplate } from "@/demo/templates";
import { CondorMark, IconPlus } from "./icons";
import { timeAgo, tiltFor } from "./format";

function SheetPreview({
  themeId,
  grid,
  tabTitles,
  itemCount,
}: {
  themeId: keyof typeof themes;
  grid?: string;
  tabTitles: string[];
  itemCount: number;
}) {
  const th = themes[themeId];
  const paperGrid = grid ?? th.gridStyle;
  return (
    <div
      className={`cc-sheet__canvas cc-sheet__canvas--${paperGrid}`}
      data-theme={themeId}
      style={{ backgroundColor: th.bg, borderColor: th.line }}
      aria-hidden="true"
    >
      <div className="cc-sheet__mini-row">
        <span className="cc-sheet__mini-card" style={{ background: th.card, borderColor: th.line }} />
        <span className="cc-sheet__mini-sticky" style={{ background: th.sticky }} />
      </div>
      <div className="cc-sheet__mini-lines" style={{ color: th.pen }}>
        {tabTitles.slice(0, 3).map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
      <span className="cc-sheet__count" style={{ color: th.muted }}>
        {itemCount === 0 ? "Blank canvas" : `${itemCount} ${itemCount === 1 ? "item" : "items"}`}
      </span>
    </div>
  );
}

function TemplatePreview({ template }: { template: BoardTemplate }) {
  const th = themes[template.themeId];
  return (
    <div
      className={`cc-tpl__preview cc-sheet__canvas--${template.grid}`}
      data-theme={template.themeId}
      style={{ backgroundColor: th.bg, borderColor: th.line }}
      aria-hidden="true"
    >
      <span className="cc-tpl__badge" style={{ color: th.accent, background: th.card, borderColor: th.line }}>
        {template.badge}
      </span>
      <div className="cc-sheet__mini-row">
        <span className="cc-sheet__mini-card" style={{ background: th.card, borderColor: th.line }} />
        <span className="cc-sheet__mini-sticky" style={{ background: th.sticky }} />
      </div>
    </div>
  );
}

export function BoardList() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const boards = useBoardStore((s) => s.boards);
  const tabs = useBoardStore((s) => s.tabs);
  const items = useBoardStore((s) => s.items);
  useEffect(() => { initApp().then(() => setReady(true)); }, []);

  const list = useMemo(
    () => Object.values(boards).sort((a, b) => b.updatedAt - a.updatedAt),
    [boards],
  );
  const tabItemCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of Object.values(items)) {
      const bid = tabs[it.tabId]?.boardId;
      if (bid) counts.set(bid, (counts.get(bid) ?? 0) + 1);
    }
    return counts;
  }, [items, tabs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.tabOrder.some((tid) => tabs[tid]?.name.toLowerCase().includes(q)),
    );
  }, [list, query, tabs]);

  const make = () => void initApp().then(() => {
    const b = createBoard("Untitled board");
    router.push(`/b/${b.id}`);
  });
  const startFromTemplate = (tplId: string) => void initApp().then(() => {
    const b = createBoardFromTemplate(tplId);
    router.push(`/b/${b.id}`);
  });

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
      <div className="cc-home__wrap">
        <header className="cc-home__head">
          <div className="cc-home__brand">
            <span className="cc-home__mark"><CondorMark size={30} /></span>
            <div>
              <h1>Condor Canvas</h1>
              <p className="cc-home__tagline">Studio paper boards for notes, sketches, links, and media — stored in your browser.</p>
            </div>
          </div>
          <div className="cc-home__meta">
            <a href="https://lastivka.dev/guide/condor/" rel="noopener" className="cc-home__guide">
              Field guide ↗
            </a>
            <SyncButton />
          </div>
        </header>

        <MoveCard />

        <div className="cc-home__actions" role="region" aria-label="Workspace actions">
          <button className="cc-homebtn cc-homebtn--primary" onClick={make}>
            <IconPlus />
            <span>New board</span>
          </button>
          <a href="/demo" className="cc-homebtn cc-homebtn--demo">
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="6 4 16 10 6 16 6 4" /></svg>
            <span>Try demo board</span>
          </a>
          <button className="cc-homebtn" onClick={() => fileRef.current?.click()}>
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13V4M6.5 7.5 10 4l3.5 3.5" /><path d="M4 13.5V16h12v-2.5" /></svg>
            <span>Open a backup</span>
          </button>
          <input ref={fileRef} type="file" accept=".condor,.puffin,application/json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} />
          {list.length > 0 && (
            <label className="cc-home__filter">
              <span className="cc-sr-only">Filter boards</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter boards or tabs…"
              />
            </label>
          )}
        </div>

        {restoreMsg && <p className="cc-home__status" role="status">{restoreMsg}</p>}

        {ready && list.length === 0 ? (
          <section className="cc-home__welcome" aria-label="Welcome">
            <div>
              <h2>Start on blank paper, or explore the sample trip board</h2>
              <p>Every board stays locally in IndexedDB, exports cleanly as PDF/PNG or backup archives, and optionally pairs across devices with a short sync code.</p>
            </div>
            <div className="cc-home__welcome-cta">
              <a href="/demo" className="cc-homebtn cc-homebtn--primary">Open sample board →</a>
            </div>
          </section>
        ) : list.length > 0 ? (
          <section className="cc-home__section" aria-labelledby="cc-boards-heading">
            <div className="cc-home__sechead">
              <h2 id="cc-boards-heading">On this device</h2>
              <span>{filtered.length} {filtered.length === 1 ? "board" : "boards"}</span>
            </div>
            {filtered.length === 0 ? (
              <p className="cc-home__status">No boards match &ldquo;{query}&rdquo;.</p>
            ) : (
              <ul className="cc-sheets">
                {filtered.map((b) => (
                  <li key={b.id} className="cc-sheetwrap" style={{ rotate: `${tiltFor(b.id, 1.1)}deg` }}>
                    <button
                      className={`cc-sheet ${b.tabOrder.length > 1 ? "cc-sheet--stack" : ""}`}
                      onClick={() => router.push(`/b/${b.id}`)}
                    >
                      <SheetPreview
                        themeId={b.themeId}
                        grid={b.grid}
                        tabTitles={b.tabOrder.map((t) => tabs[t]?.name).filter((n): n is string => Boolean(n))}
                        itemCount={tabItemCount.get(b.id) ?? 0}
                      />
                      <div className="cc-sheet__foot">
                        <span className="cc-sheet__name">{b.name}</span>
                        <span className="cc-sheet__meta">
                          {b.tabOrder.length} {b.tabOrder.length === 1 ? "tab" : "tabs"} · {timeAgo(b.updatedAt)}
                        </span>
                      </div>
                    </button>
                    {confirmId === b.id ? (
                      <div className="cc-sheet__confirm" role="alertdialog" aria-label={`Delete ${b.name}?`}>
                        <span>Delete board?</span>
                        <div>
                          <button
                            type="button"
                            className="cc-sheet__confirm-go"
                            onClick={() => {
                              deleteBoard(b.id);
                              setConfirmId(null);
                            }}
                          >
                            Delete
                          </button>
                          <button type="button" onClick={() => setConfirmId(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="cc-sheet__del"
                        aria-label={`Delete board ${b.name}`}
                        title={`Delete ${b.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmId(b.id);
                        }}
                      >
                        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                          <path d="M4 4l8 8M12 4 4 12" />
                        </svg>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        <section className="cc-home__section" aria-labelledby="cc-templates-heading">
          <div className="cc-home__sechead">
            <h2 id="cc-templates-heading">Start from a sheet</h2>
            <span>Ready-made paper, tabs &amp; layouts</span>
          </div>
          <div className="cc-templates">
            {BOARD_TEMPLATES.map((tpl) => (
              <button key={tpl.id} className="cc-tpl" onClick={() => startFromTemplate(tpl.id)}>
                <TemplatePreview template={tpl} />
                <div className="cc-tpl__body">
                  <strong>{tpl.name}</strong>
                  <span>{tpl.tagline}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </ThemeProvider>
  );
}
