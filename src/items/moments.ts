import type { LinkItem } from "@/model/types";
import { newId } from "@/model/ids";
import { videoInfo, videoSize } from "./video";

export const MOMENT_ROW = 30;

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
}

/** "1:32", "1:02:05" or plain seconds; null if it isn't a time. */
export function parseTime(s: string): number | null {
  const t = s.trim();
  if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return null;
  return t.split(":").reduce((acc, p) => acc * 60 + Number(p), 0);
}

/** Video card height: picture + title bar, plus one row per moment. */
export function videoCardHeight(v: LinkItem): number {
  const info = videoInfo(v.url);
  const base = info ? videoSize(info, v.w).h : v.h;
  const n = v.moments?.length ?? 0;
  return base + (n ? n * MOMENT_ROW + 8 : 0);
}

export function addMoment(v: LinkItem, t: number, text: string): LinkItem {
  const moments = [...(v.moments ?? []), { id: newId(), t: Math.round(t), text: text.trim() }].sort((a, b) => a.t - b.t);
  const next = { ...v, moments };
  return { ...next, h: videoCardHeight(next) };
}

export function removeMoment(v: LinkItem, id: string): LinkItem {
  const next = { ...v, moments: (v.moments ?? []).filter((m) => m.id !== id) };
  return { ...next, h: videoCardHeight(next) };
}
