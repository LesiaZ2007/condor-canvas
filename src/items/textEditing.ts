import { createStore } from "zustand/vanilla";
import type { StickyItem, TextItem, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore, nextZ, sealHistory } from "@/store/boardStore";
import { toolStore } from "@/canvas/tools";

type Editable = TextItem | StickyItem;
/** `draft` is a new note that is not on the board until something is typed. */
export const editStore = createStore<{ editingId: string | null; draft: Editable | null }>(() => ({ editingId: null, draft: null }));
export type EditSession = { id: string; key: string };

export const STICKY_SIZE = 180;

export function newDraft(kind: "text" | "sticky", tabId: string, at: Vec): Editable {
  const base = { id: newId(), tabId, x: at.x, y: at.y, z: nextZ(tabId), rot: 0, updatedAt: 0 };
  return kind === "text"
    ? { ...base, kind: "text", doc: [], w: 260, h: 40,
        font: toolStore.getState().textFont, size: toolStore.getState().textSize, color: toolStore.getState().textColor }
    : { ...base, kind: "sticky", text: "", w: STICKY_SIZE, h: STICKY_SIZE,
        color: toolStore.getState().stickyColor, font: toolStore.getState().stickyFont };
}

export function beginEdit(item: Editable): EditSession {
  const inStore = !!boardStore.getState().items[item.id];
  editStore.setState({ editingId: item.id, draft: inStore ? null : item });
  return { id: item.id, key: `${item.id}:${newId()}` };
}

/** Every change in one session merges into a single undo step. */
export function commitEdit(s: EditSession, patch: Partial<TextItem> | Partial<StickyItem>): void {
  const base = (boardStore.getState().items[s.id] as Editable | undefined) ?? editStore.getState().draft;
  if (!base) return;
  apply([{ t: "put", item: { ...base, ...patch } as Editable }], { mergeKey: s.key });
  if (editStore.getState().draft) editStore.setState({ draft: null });
}

let tapEndedEdit = false;
/** The canvas marks a tap that closed an open note, so that same tap doesn't also start a new one. */
export const markTapEndedEdit = () => { tapEndedEdit = true; };
export const consumeTapEndedEdit = () => { const v = tapEndedEdit; tapEndedEdit = false; return v; };

/** An emptied note is removed as part of the same undo step as the typing, so redo can't bring it back empty. */
export function endEdit(id: string, empty: boolean, session?: EditSession | null): void {
  finisher = null;
  if (empty && boardStore.getState().items[id]) apply([{ t: "del", id }], session ? { mergeKey: session.key } : {});
  sealHistory();
  editStore.setState({ editingId: null, draft: null });
}

// ---- Finishing an edit from outside (the text menu can hold focus while a note stays open) ----
let finisher: (() => void) | null = null;
export const registerFinisher = (fn: (() => void) | null) => { finisher = fn; };
/** Ends the open note edit, if any (e.g. a tap on the board while focus is in the text menu). */
export const finishCurrentEdit = () => { const f = finisher; finisher = null; f?.(); };

/**
 * Bold/italic/… while typing: applies to the highlighted text, or to the whole note when nothing is
 * highlighted (so the button always visibly does something).
 */
export function formatWhileEditing(cmd: string, arg?: string): void {
  const el = document.querySelector<HTMLElement>(".pb-note--editing");
  if (!el) return;
  const sel = window.getSelection();
  const inside = !!sel && sel.rangeCount > 0 && el.contains(sel.anchorNode);
  const whole = !inside || sel!.isCollapsed;
  el.focus();
  if (whole && sel) {
    const r = document.createRange();
    r.selectNodeContents(el);
    sel.removeAllRanges(); sel.addRange(r);
  }
  document.execCommand(cmd, false, arg);
  if (whole && sel) sel.collapseToEnd();
}
