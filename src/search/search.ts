import type { Item } from "@/model/types";

export type ResultKind = "note" | "sticky" | "link" | "video" | "image" | "area" | "shape";
export type SearchResult = {
  itemId: string; tabId: string; boardId: string; tabName: string;
  kind: ResultKind; title: string; snippet: string; score: number;
};
export type TabPlace = Record<string, { boardId: string; tabName: string }>;

/** Lowercase, accents removed, so "Café" matches "cafe". */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** The searchable words of an item: a title (names, headings) and body text. */
export function textOf(item: Item): { title: string; body: string; kind?: ResultKind; moments?: string[] } {
  switch (item.kind) {
    case "text": {
      const lines = item.doc.map((b) => b.spans.map((s) => s.text).join("").trim()).filter(Boolean);
      return { title: lines[0] ?? "", body: lines.slice(1).join(" "), kind: "note" };
    }
    case "sticky": {
      const [first = "", ...rest] = item.text.split("\n");
      return { title: first.trim(), body: rest.join(" ").trim(), kind: "sticky" };
    }
    case "link": {
      const video = !!item.moments || /youtu\.?be|vimeo/.test(item.url);
      return {
        title: item.label || item.title || item.url,
        body: [item.label ? item.title : "", item.site, item.description, item.url].filter(Boolean).join(" "),
        kind: video ? "video" : "link",
        moments: item.moments?.map((m) => `${clock(m.t)} ${m.text}`),
      };
    }
    case "image": return { title: item.label ?? "", body: "", kind: "image" };
    case "frame": return { title: item.name, body: "", kind: "area" };
    default: return { title: "", body: "" };
  }
}

/** Every word of the query must appear; matches in titles rank first. */
export function searchItems(query: string, items: Item[], where: TabPlace, limit = 60): SearchResult[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: SearchResult[] = [];
  for (const item of items) {
    const place = where[item.tabId];
    if (!place) continue;
    const t = textOf(item);
    if (!t.kind) continue;
    const title = fold(t.title), body = fold(t.body);
    const moments = t.moments ?? [];
    const all = [title, body, ...moments.map(fold)].join(" ");
    if (!words.every((w) => all.includes(w))) continue;
    const inTitle = words.filter((w) => title.includes(w)).length;
    const moment = moments.find((m) => words.some((w) => fold(m).includes(w)) && !words.every((w) => title.includes(w)));
    const snippet = moment ?? (t.body ? t.body.slice(0, 120) : "");
    out.push({ itemId: item.id, tabId: item.tabId, boardId: place.boardId, tabName: place.tabName,
      kind: t.kind, title: t.title || "Untitled", snippet, score: inTitle * 10 + (title.startsWith(words[0]) ? 5 : 0) + item.updatedAt / 1e15 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
