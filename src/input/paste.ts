import type { Item, LinkItem, TextItem, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, nextZ, type Op } from "@/store/boardStore";
import { videoInfo, videoSize } from "@/items/video";

export type ClipboardInput = { files: Blob[]; text: string; html: string };
export type PasteAction =
  | { kind: "images"; files: Blob[] }
  | { kind: "pdf"; files: Blob[] }
  | { kind: "link"; url: string }
  | { kind: "text"; text: string }
  | { kind: "internal"; token: string };

const URL_RE = /^(https?:\/\/|www\.)[^\s<>"]+$/i;
export const isUrl = (s: string) => URL_RE.test(s.trim());
const normalizeUrl = (s: string) => (s.trim().toLowerCase().startsWith("www.") ? `https://${s.trim()}` : s.trim());

/** A PDF file, by its type or (when the system gives none) by its name. */
const isPdf = (f: Blob) => f.type === "application/pdf" || (!f.type && /\.pdf$/i.test((f as File).name ?? ""));

/** Decides what a paste or drop contains. Pure, so it can be tested without a browser clipboard. */
export function classifyClipboard(c: ClipboardInput): PasteAction[] {
  // data-puffin: copied from the app before it was renamed
  const token = /data-(?:condor|puffin)="([^"]+)"/.exec(c.html)?.[1];
  if (token) return [{ kind: "internal", token }];
  const images = c.files.filter((f) => f.type.startsWith("image/"));
  const pdfs = c.files.filter(isPdf);
  if (images.length || pdfs.length) {
    const out: PasteAction[] = [];
    if (images.length) out.push({ kind: "images", files: images });
    if (pdfs.length) out.push({ kind: "pdf", files: pdfs });
    return out;
  }
  const text = c.text.trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.every(isUrl)) return lines.map((l) => ({ kind: "link", url: normalizeUrl(l) }));
  return [{ kind: "text", text: c.text.replace(/\r\n/g, "\n").trim() }];
}

// ---------- copying items inside the app ----------
const clip = new Map<string, Item[]>();

/** Remembers items for an in-app paste and returns the token placed in the clipboard HTML. */
export function copyItems(items: Item[]): string {
  const token = newId();
  clip.clear();
  clip.set(token, structuredClone(items));
  return token;
}

/** Pastes copied items as new items; offsets them by 24 px, or centres them on `at`. Returns new ids. */
export function pasteInternal(token: string, tabId: string, at: Vec | null): string[] {
  const items = clip.get(token);
  if (!items?.length) return [];
  const minX = Math.min(...items.map((i) => i.x)), minY = Math.min(...items.map((i) => i.y));
  const maxX = Math.max(...items.map((i) => i.x + i.w)), maxY = Math.max(...items.map((i) => i.y + i.h));
  const dx = at ? at.x - (minX + maxX) / 2 : 24;
  const dy = at ? at.y - (minY + maxY) / 2 : 24;
  let z = nextZ(tabId);
  const ops: Op[] = items.map((it) => {
    const copy = { ...structuredClone(it), id: newId(), tabId, x: it.x + dx, y: it.y + dy, z: z++ } as Item;
    if (copy.kind === "ink") {
      copy.strokes = copy.strokes.map((s) => ({ ...s, id: newId(), points: s.points.map(([x, y, p]) => [x + dx, y + dy, p] as [number, number, number]) }));
    }
    if (copy.kind === "arrow") {
      if ("point" in copy.from) copy.from = { point: { x: copy.from.point.x + dx, y: copy.from.point.y + dy } };
      if ("point" in copy.to) copy.to = { point: { x: copy.to.point.x + dx, y: copy.to.point.y + dy } };
    }
    return { t: "put", item: copy };
  });
  // Clip for repeated pastes keeps stepping down-right.
  clip.set(token, ops.map((o) => (o as { item: Item }).item));
  apply(ops);
  return ops.map((o) => (o as { item: Item }).item.id);
}

// ---------- making items from pasted links and text ----------
export function linkItem(tabId: string, url: string, at: Vec, z: number): LinkItem {
  const video = videoInfo(url);
  return { id: newId(), tabId, kind: "link", url, x: at.x, y: at.y, ...(video ? videoSize(video) : { w: 300, h: 92 }), z, rot: 0, updatedAt: 0 };
}

export function textItemFromPlain(tabId: string, text: string, at: Vec, z: number): TextItem {
  const doc = text.split("\n").map((line) => {
    const li = /^\s*[-*•]\s+(.*)$/.exec(line);
    return li ? { type: "li" as const, spans: [{ text: li[1] }] } : { type: "p" as const, spans: [{ text: line }] };
  });
  const longest = Math.max(...text.split("\n").map((l) => l.length));
  const w = Math.min(420, Math.max(160, longest * 8));
  return { id: newId(), tabId, kind: "text", doc, x: at.x, y: at.y, w, h: 24 * doc.length + 16, z, rot: 0, updatedAt: 0 };
}

/** Links and text from one paste, stacked downward from `at`, as one undo step. */
export function placeLinksAndText(tabId: string, actions: PasteAction[], at: Vec): string[] {
  let y = at.y;
  let z = nextZ(tabId);
  const ops: Op[] = [];
  for (const a of actions) {
    if (a.kind === "link") { const it = linkItem(tabId, a.url, { x: at.x, y }, z++); ops.push({ t: "put", item: it }); y += it.h + 16; }
    if (a.kind === "text") { const it = textItemFromPlain(tabId, a.text, { x: at.x, y }, z++); ops.push({ t: "put", item: it }); y += it.h + 16; }
  }
  apply(ops);
  return ops.map((o) => (o as { item: Item }).item.id);
}
