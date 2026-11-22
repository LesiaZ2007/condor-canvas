"use client";
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent as RPE, type ReactNode, type RefObject } from "react";
import { useStore } from "zustand";
import type { StickyItem, TextItem } from "@/model/types";
import { apply, boardStore } from "@/store/boardStore";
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

type Align = "left" | "center" | "right";

function FmtButton({ label, onPress, active, children }: { label: string; onPress: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} aria-pressed={active}
      onPointerDown={(e: RPE) => { e.preventDefault(); e.stopPropagation(); onPress(); }}>{children}</button>
  );
}
const exec = (cmd: string, arg?: string) => () => { document.execCommand(cmd, false, arg); };
const ALIGN_PATH: Record<Align, string> = { left: "M2 4h12M2 8h8M2 12h10", center: "M2 4h12M4 8h8M3 12h10", right: "M2 4h12M6 8h8M4 12h10" };

/** Floats above a note while typing; stays the same size at any zoom. */
function FormatBar({ align, onAlign }: { align: Align; onAlign: (a: Align) => void }) {
  return (
    <div className="pb-format" data-no-canvas onPointerDown={(e) => e.stopPropagation()}>
      <FmtButton label="Bold" onPress={exec("bold")}><b>B</b></FmtButton>
      <FmtButton label="Italic" onPress={exec("italic")}><i>I</i></FmtButton>
      <FmtButton label="Underline" onPress={exec("underline")}><u>U</u></FmtButton>
      <FmtButton label="Strikethrough" onPress={exec("strikeThrough")}><s>S</s></FmtButton>
      <span className="pb-format__sep" />
      <FmtButton label="Heading" onPress={exec("formatBlock", "h3")}>H</FmtButton>
      <FmtButton label="Normal text" onPress={exec("formatBlock", "p")}>¶</FmtButton>
      <FmtButton label="Bulleted list" onPress={exec("insertUnorderedList")}>•</FmtButton>
      <span className="pb-format__sep" />
      {(["left", "center", "right"] as const).map((a) => (
        <FmtButton key={a} label={`Align ${a}`} active={align === a} onPress={() => onAlign(a)}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d={ALIGN_PATH[a]} />
          </svg>
        </FmtButton>
      ))}
    </div>
  );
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
  if (!editing) return <div ref={view} className={cls} style={look} dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <>
      <FormatBar align={item.align ?? "left"} onAlign={(a) => { if (session.current) commitEdit(session.current, { align: a }); }} />
      <div ref={el} className={`${cls} pb-note--editing`} style={look} contentEditable suppressContentEditableWarning data-no-canvas
        onKeyUp={(e) => { if (e.key === " ") shortcut(el.current!); }}
        onKeyDown={(e) => { if (e.key === "Escape") el.current?.blur(); e.stopPropagation(); }}
        onInput={() => { if (session.current) commitEdit(session.current, { doc: parseEditable(el.current!) }); }}
        onBlur={() => endEdit(item.id, plainOf(parseEditable(el.current!)).trim() === "")} />
    </>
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
      onBlur={() => endEdit(item.id, el.current!.innerText.trim() === "")} />
  );
}
