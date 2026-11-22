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

export function endEdit(id: string, empty: boolean): void {
  if (empty && boardStore.getState().items[id]) apply([{ t: "del", id }], { undoable: false });
  sealHistory();
  editStore.setState({ editingId: null, draft: null });
}
