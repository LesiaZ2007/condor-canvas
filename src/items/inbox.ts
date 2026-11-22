import type { Board, InboxEntry } from "@/model/types";
import { newId } from "@/model/ids";
import { isUrl } from "@/input/paste";

export type Shared = { url?: string; title?: string; text?: string; blobKeys?: string[] };

const URL_IN_TEXT = /(https?:\/\/[^\s<>"]+)/i;

/** What a share (or bookmark click) brings in: a link, some text, or pictures. */
export function entriesFromShare(s: Shared): InboxEntry[] {
  const at = Date.now();
  const out: InboxEntry[] = [];
  for (const k of s.blobKeys ?? []) out.push({ id: newId(), kind: "image", blobKey: k, at });
  const text = (s.text ?? "").trim();
  let url = s.url?.trim() || undefined;
  let note: string | undefined;
  if (!url && text) {
    if (isUrl(text)) url = text;
    else {
      const m = URL_IN_TEXT.exec(text);
      if (m) { url = m[1]; note = text.replace(m[1], "").trim() || undefined; }
    }
  }
  if (url) out.push({ id: newId(), kind: "link", url, title: s.title?.trim() || undefined, note, at });
  else if (text) out.push({ id: newId(), kind: "text", text, at });
  return out;
}

export const addToInbox = (b: Board, entries: InboxEntry[]): Board =>
  ({ ...b, inbox: [...[...entries].reverse(), ...(b.inbox ?? [])] });

export const removeFromInbox = (b: Board, id: string): Board =>
  ({ ...b, inbox: (b.inbox ?? []).filter((e) => e.id !== id) });

export const LAST_BOARD_KEY = "cc-last-board";
