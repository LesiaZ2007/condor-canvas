"use client";
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent as RPE, type ReactNode, type RefObject } from "react";
import { useStore } from "zustand";
import type { StickyItem, TextItem } from "@/model/types";
import { apply, boardStore } from "@/store/boardStore";
import { blocksToHtml, parseEditable, plainOf } from "./textDoc";
import { beginEdit, commitEdit, editStore, endEdit, registerFinisher, STICKY_SIZE, type EditSession } from "./textEditing";

/** Live markdown-ish shortcuts: "# " → heading, "- " → list, at the start of a line. */
function shortcut(root: HTMLElement) {
  const sel = window.getSelection();
  const node = sel?.anchorNode;
  if (!node || !root.contains(node)) return;
  const text = node.textContent ?? "";
  const m = /^(#{1,3}|[-*•])\s$/.exec(text.slice(0, sel!.anchorOffset));
  if (!m) return;
  const range = document.createRange();
  range.setStart(node, 0); range.setEnd(node, m[0].length);
  sel!.removeAllRanges(); sel!.addRange(range);
  document.execCommand("delete");
  document.execCommand(m[1].startsWith("#") ? "formatBlock" : "insertUnorderedList", false, m[1].startsWith("#") ? "h3" : undefined);
}

/** Content is written into the editable element once per session, so typing never resets the caret. */
function useEditing(item: TextItem | StickyItem, initial: () => void) {
  const editing = useStore(editStore, (s) => s.editingId === item.id);
  const el = useRef<HTMLDivElement>(null);
  const session = useRef<EditSession | null>(null);
  useEffect(() => {
    if (!editing || !el.current) return;
    session.current = beginEdit(item);
    initial();
    el.current.focus();
    const r = document.createRange();
    r.selectNodeContents(el.current); r.collapse(false);
    window.getSelection()?.removeAllRanges(); window.getSelection()?.addRange(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);
  return { editing, el, session };
}

/** Keeps the stored height equal to what's actually drawn, so selection boxes and arrows line up. */
function useAutoHeight(id: string, el: RefObject<HTMLDivElement | null>, min: number) {
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    const sync = () => {
      const h = Math.max(min, Math.ceil(node.offsetHeight));
      const cur = boardStore.getState().items[id];
      if (cur && Math.abs(cur.h - h) > 1) apply([{ t: "put", item: { ...cur, h } }], { undoable: false });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(node);
    return () => ro.disconnect();
  });
}

export function TextNote({ item }: { item: TextItem }) {
  const html = blocksToHtml(item.doc);
  const { editing, el, session } = useEditing(item, () => { el.current!.innerHTML = html || "<p><br></p>"; });
  const view = useRef<HTMLDivElement>(null);
  useAutoHeight(item.id, editing ? el : view, 28);
  const look: CSSProperties = {
    fontSize: item.size ?? 15,
    color: item.color && item.color !== "auto" ? item.color : undefined,
    textAlign: item.align ?? "left",
    background: item.bg ?? undefined,
    boxShadow: item.bg ? "var(--pb-shadow)" : undefined,
  };
  const cls = `pb-note pb-font-${item.font ?? "sans"} ${item.bg ? "pb-note--boxed" : ""}`;
  const finish = () => endEdit(item.id, !el.current || plainOf(parseEditable(el.current)).trim() === "", session.current);
  // The text menu (selection bar) may take focus while the note stays open; a tap on the board ends it.
  useEffect(() => { if (editing) registerFinisher(finish); return () => { if (editing) registerFinisher(null); }; }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!editing) return <div ref={view} className={cls} style={look} dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div ref={el} className={`${cls} pb-note--editing`} style={look} contentEditable suppressContentEditableWarning data-no-canvas
      onKeyUp={(e) => { if (e.key === " ") shortcut(el.current!); }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); finish(); el.current?.blur(); } e.stopPropagation(); }}
      onInput={() => { if (session.current) commitEdit(session.current, { doc: parseEditable(el.current!) }); }}
      onBlur={(e) => { if ((e.relatedTarget as Element | null)?.closest?.(".pb-selbar")) return; finish(); }} />
  );
}

export function Sticky({ item }: { item: StickyItem }) {
  const { editing, el, session } = useEditing(item, () => { el.current!.innerText = item.text; });
  const view = useRef<HTMLDivElement>(null);
  useAutoHeight(item.id, editing ? el : view, STICKY_SIZE);
  const look = { background: item.color ?? undefined };
  const cls = `pb-sticky ${item.font === "type" ? "pb-sticky--type" : ""}`;
  if (!editing) return <div ref={view} className={cls} style={look}>{item.text}</div>;
  return (
    <div ref={el} className={`${cls} pb-sticky--editing`} style={look} contentEditable="plaintext-only" suppressContentEditableWarning data-no-canvas
      onKeyDown={(e) => { if (e.key === "Escape") el.current?.blur(); e.stopPropagation(); }}
      onInput={() => { if (session.current) commitEdit(session.current, { text: el.current!.innerText.replace(/\n$/, "") }); }}
      onBlur={() => endEdit(item.id, el.current!.innerText.trim() === "", session.current)} />
  );
}
