"use client";
import { useEffect, useRef } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Vec } from "@/model/types";
import { apply, boardStore } from "@/store/boardStore";
import { selStore, clearSelection, isEmpty } from "@/select/selectTool";
import { deleteSelection } from "@/select/selection";
import { reorderLayers } from "@/select/layers";
import { editStore } from "@/items/textEditing";
import { setTool } from "@/canvas/tools";
import { copySelection, duplicateSelection, pasteFromSystem } from "@/input/usePaste";
import { deleteTabSafely } from "@/persist/bootstrap";
import { showToast } from "./Toast";

type Menu =
  | { kind: "canvas"; x: number; y: number; tabId: string; at: Vec }
  | { kind: "tab"; x: number; y: number; tabId: string; onRename: () => void };
const menuStore = createStore<{ menu: Menu | null }>(() => ({ menu: null }));
export const openMenu = (menu: Menu) => menuStore.setState({ menu });
const close = () => menuStore.setState({ menu: null });

type Entry = { label: string; run: () => void; danger?: boolean; hint?: string } | "sep";

export async function deleteTabWithUndo(tabId: string) {
  const name = boardStore.getState().tabs[tabId]?.name ?? "Tab";
  if (await deleteTabSafely(tabId)) showToast(`Deleted “${name}”`, true);
}

function canvasEntries(m: Extract<Menu, { kind: "canvas" }>): Entry[] {
  const sel = selStore.getState().sel;
  const items = boardStore.getState().items;
  if (isEmpty(sel)) {
    return [{ label: "Paste", hint: "Ctrl+V", run: () => void pasteFromSystem(m.tabId, m.at) }];
  }
  const one = sel.itemIds.length === 1 && sel.strokeRefs.length === 0 ? items[sel.itemIds[0]] : undefined;
  const out: Entry[] = [];
  if (one?.kind === "text" || one?.kind === "sticky") out.push({ label: "Edit text", run: () => editStore.setState({ editingId: one.id }) });
  if (one?.kind === "link") out.push({ label: "Open link", run: () => window.open(one.url, "_blank", "noopener,noreferrer") });
  if (one?.kind === "link" || one?.kind === "image") out.push({ label: one.label ? "Edit label" : "Add label", run: () => { setTool("select"); selStore.setState({ panel: "label" }); } });
  if (one?.kind === "image") out.push({ label: "Border…", run: () => { setTool("select"); selStore.setState({ panel: "border" }); } });
  if (out.length) out.push("sep");
  out.push(
    { label: "Copy", hint: "Ctrl+C", run: () => void copySelection(false) },
    { label: "Cut", hint: "Ctrl+X", run: () => void copySelection(true) },
    { label: "Duplicate", hint: "Ctrl+D", run: () => duplicateSelection(m.tabId) },
  );
  if (sel.itemIds.length) {
    out.push("sep",
      { label: "Bring to front", run: () => apply(reorderLayers(sel.itemIds, boardStore.getState().items, "front")) },
      { label: "Send to back", run: () => apply(reorderLayers(sel.itemIds, boardStore.getState().items, "back")) });
  }
  out.push("sep", {
    label: "Delete", hint: "Del", danger: true,
    run: () => { apply(deleteSelection(sel, boardStore.getState().items)); clearSelection(); showToast("Deleted", true); },
  });
  return out;
}

function tabEntries(m: Extract<Menu, { kind: "tab" }>): Entry[] {
  const s = boardStore.getState();
  const board = s.boards[s.tabs[m.tabId]?.boardId ?? ""];
  const out: Entry[] = [{ label: "Rename", run: m.onRename }];
  if (board && board.tabOrder.length > 1) out.push("sep", { label: "Delete tab", danger: true, run: () => void deleteTabWithUndo(m.tabId) });
  return out;
}

export function ContextMenu() {
  const menu = useStore(menuStore, (s) => s.menu);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", close);
    };
  }, [menu]);
  useEffect(() => {
    // keep it on screen
    const el = ref.current;
    if (!el || !menu) return;
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) el.style.left = `${Math.max(8, window.innerWidth - r.width - 8)}px`;
    if (r.bottom > window.innerHeight - 8) el.style.top = `${Math.max(8, window.innerHeight - r.height - 8)}px`;
  }, [menu]);
  if (!menu) return null;
  const entries = menu.kind === "canvas" ? canvasEntries(menu) : tabEntries(menu);
  return (
    <div ref={ref} className="pb-menu" role="menu" style={{ left: menu.x, top: menu.y }} data-no-canvas
      onContextMenu={(e) => e.preventDefault()}>
      {entries.map((e, i) => e === "sep"
        ? <hr key={`s${i}`} />
        : (
          <button key={e.label} role="menuitem" className={e.danger ? "pb-menu__danger" : undefined}
            onClick={() => { close(); e.run(); }}>
            <span>{e.label}</span>{e.hint && <kbd>{e.hint}</kbd>}
          </button>
        ))}
    </div>
  );
}
