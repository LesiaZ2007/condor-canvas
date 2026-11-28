"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import { addTab, renameBoard, renameTab, reorderTabs, setActiveTab, useBoardStore } from "@/store/boardStore";
import { IconBack, IconPlus } from "./icons";
import { deleteTabWithUndo, openMenu } from "./ContextMenu";
import { SaveNotice } from "./SaveNotice";
import { SyncNotice } from "./SyncPanel";
import { HistoryMenu } from "./HistoryMenu";
import { DisplaySettings } from "./DisplaySettings";
import { AreasMenu } from "./AreasMenu";
import { ExportMenu } from "./ExportMenu";
import { SearchButton } from "./SearchPanel";
import { InboxTray } from "./InboxTray";

export function TopBar({ boardId, onBack, demo = false }: { boardId: string; onBack?: () => void; demo?: boolean }) {
  const board = useBoardStore((s) => s.boards[boardId]);
  const tabs = useBoardStore((s) => s.tabs);
  const active = useBoardStore((s) => s.activeTabId);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const cancelled = useRef(false);
  if (!board) return null;

  const startEdit = (id: string) => { cancelled.current = false; setEditing(id); setDraft(tabs[id]?.name ?? ""); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>, id: string) => {
    if (e.key === "Enter") { renameTab(id, draft); setEditing(null); }
    if (e.key === "Escape") { cancelled.current = true; setEditing(null); }
  };
  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const order = board.tabOrder.filter((t) => t !== dragId);
    order.splice(order.indexOf(targetId), 0, dragId);
    reorderTabs(board.id, order);
    setDragId(null);
  };

  return (
    <header className="cc-topbar">
      <button className="cc-topbar__back" onClick={onBack} aria-label="All boards"><IconBack /></button>
      {editing === "__board" ? (
        <input className="cc-topbar__name cc-topbar__name--editing" aria-label="Board name" autoFocus value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { renameBoard(board.id, draft); setEditing(null); }
            if (e.key === "Escape") { cancelled.current = true; setEditing(null); }
          }}
          onBlur={() => { if (!cancelled.current) renameBoard(board.id, draft); cancelled.current = false; setEditing(null); }} />
      ) : (
        <span className="cc-topbar__name" title="Double-click to rename"
          onDoubleClick={() => { cancelled.current = false; setEditing("__board"); setDraft(board.name); }}>{board.name}</span>
      )}
      <nav className="cc-tabs" role="tablist" aria-label="Tabs">
        {board.tabOrder.map((id) => {
          const tab = tabs[id];
          if (!tab) return null;
          if (editing === id) {
            return (
              <input key={id} className="cc-tab cc-tab--editing" aria-label="Tab name" autoFocus value={draft}
                onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => onKey(e, id)}
                onBlur={() => { if (!cancelled.current) renameTab(id, draft); cancelled.current = false; setEditing(null); }} />
            );
          }
          const closable = active === id && board.tabOrder.length > 1;
          return (
            <span key={id} className={`cc-tabwrap ${closable ? "cc-tabwrap--closable" : ""}`}>
            <button role="tab" aria-selected={active === id} className="cc-tab" draggable
              onClick={() => setActiveTab(id)} onDoubleClick={() => startEdit(id)}
              onContextMenu={(e) => { e.preventDefault(); openMenu({ kind: "tab", x: e.clientX, y: e.clientY, tabId: id, onRename: () => startEdit(id) }); }}
              onDragStart={() => setDragId(id)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(id)}>
              {tab.name}
            </button>
            {closable && (
              <button className="cc-tab__close" aria-label={`Delete tab ${tab.name}`} title="Delete tab"
                onClick={() => void deleteTabWithUndo(id)}>
                <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3L3 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            )}
            </span>
          );
        })}
        <button className="cc-tabs__add" aria-label="Add tab"
          onClick={() => { const t = addTab(board.id, "Untitled"); setActiveTab(t.id); startEdit(t.id); }}>
          <IconPlus />
        </button>
      </nav>
      <div className="cc-topbar__right">
        {demo ? (
          <span className="cc-savenotice cc-savenotice--demo" role="status">Demo · local only</span>
        ) : (
          <>
            <SaveNotice />
            <SyncNotice boardId={boardId} />
          </>
        )}
        <div className="cc-toptools">
          <SearchButton boardId={boardId} />
          {!demo && <InboxTray boardId={boardId} />}
          <AreasMenu />
          {!demo && <HistoryMenu boardId={boardId} />}
          <ExportMenu boardId={boardId} />
          <DisplaySettings boardId={boardId} />
        </div>
      </div>
    </header>
  );
}
