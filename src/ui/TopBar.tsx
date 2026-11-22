"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import { addTab, renameBoard, renameTab, reorderTabs, setActiveTab, useBoardStore } from "@/store/boardStore";
import { IconBack, IconPlus } from "./icons";
import { SaveNotice } from "./SaveNotice";

export function TopBar({ boardId, onBack }: { boardId: string; onBack?: () => void }) {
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
    <header className="pb-topbar">
      <button className="pb-topbar__back" onClick={onBack} aria-label="All boards"><IconBack /></button>
      {editing === "__board" ? (
        <input className="pb-topbar__name pb-topbar__name--editing" aria-label="Board name" autoFocus value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { renameBoard(board.id, draft); setEditing(null); }
            if (e.key === "Escape") { cancelled.current = true; setEditing(null); }
          }}
          onBlur={() => { if (!cancelled.current) renameBoard(board.id, draft); cancelled.current = false; setEditing(null); }} />
      ) : (
        <span className="pb-topbar__name" title="Double-click to rename"
          onDoubleClick={() => { cancelled.current = false; setEditing("__board"); setDraft(board.name); }}>{board.name}</span>
      )}
      <nav className="pb-tabs" role="tablist" aria-label="Tabs">
        {board.tabOrder.map((id) => {
          const tab = tabs[id];
          if (!tab) return null;
          if (editing === id) {
            return (
              <input key={id} className="pb-tab pb-tab--editing" aria-label="Tab name" autoFocus value={draft}
                onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => onKey(e, id)}
                onBlur={() => { if (!cancelled.current) renameTab(id, draft); cancelled.current = false; setEditing(null); }} />
            );
          }
          return (
            <button key={id} role="tab" aria-selected={active === id} className="pb-tab" draggable
              onClick={() => setActiveTab(id)} onDoubleClick={() => startEdit(id)}
              onContextMenu={(e) => { e.preventDefault(); startEdit(id); }}
              onDragStart={() => setDragId(id)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(id)}>
              {tab.name}
            </button>
          );
        })}
        <button className="pb-tabs__add" aria-label="Add tab"
          onClick={() => { const t = addTab(board.id, "Untitled"); setActiveTab(t.id); startEdit(t.id); }}>
          <IconPlus />
        </button>
      </nav>
      <SaveNotice />
    </header>
  );
}
