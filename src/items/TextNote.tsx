"use client";
import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import type { StickyItem, TextItem } from "@/model/types";
import { blocksToHtml, parseEditable, plainOf } from "./textDoc";
import { beginEdit, commitEdit, editStore, endEdit, STICKY_SIZE, type EditSession } from "./textEditing";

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

export function TextNote({ item }: { item: TextItem }) {
  const html = blocksToHtml(item.doc);
  const { editing, el, session } = useEditing(item, () => { el.current!.innerHTML = html || "<p><br></p>"; });
  const look = { fontSize: item.size ?? 15, color: item.color && item.color !== "auto" ? item.color : undefined, background: item.bg ?? undefined, padding: item.bg ? "10px 12px" : undefined, borderRadius: item.bg ? "var(--pb-radius)" : undefined, boxShadow: item.bg ? "var(--pb-shadow)" : undefined };
  const cls = `pb-note pb-font-${item.font ?? "sans"}`;
  if (!editing) return <div className={cls} style={look} dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div ref={el} className={`${cls} pb-note--editing`} style={look} contentEditable suppressContentEditableWarning data-no-canvas
      onKeyUp={(e) => { if (e.key === " ") shortcut(el.current!); }}
      onKeyDown={(e) => { if (e.key === "Escape") el.current?.blur(); e.stopPropagation(); }}
      onInput={() => {
        const doc = parseEditable(el.current!);
        if (session.current) commitEdit(session.current, { doc, h: Math.max(40, el.current!.scrollHeight) });
      }}
      onBlur={() => endEdit(item.id, plainOf(parseEditable(el.current!)).trim() === "")} />
  );
}

export function Sticky({ item }: { item: StickyItem }) {
  const { editing, el, session } = useEditing(item, () => { el.current!.innerText = item.text; });
  const look = { background: item.color ?? undefined };
  const cls = `pb-sticky ${item.font === "type" ? "pb-sticky--type" : ""}`;
  if (!editing) return <div className={cls} style={look}>{item.text}</div>;
  return (
    <div ref={el} className={`${cls} pb-sticky--editing`} style={look} contentEditable="plaintext-only" suppressContentEditableWarning data-no-canvas
      onKeyDown={(e) => { if (e.key === "Escape") el.current?.blur(); e.stopPropagation(); }}
      onInput={() => {
        const text = el.current!.innerText.replace(/\n$/, "");
        if (session.current) commitEdit(session.current, { text, h: Math.max(STICKY_SIZE, el.current!.scrollHeight) });
      }}
      onBlur={() => endEdit(item.id, el.current!.innerText.trim() === "")} />
  );
}
