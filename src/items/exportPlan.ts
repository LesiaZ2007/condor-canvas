import type { Rect } from "@/model/types";

export const EXPORT_PAD = 40;
const MAX_SIDE = 8000; // browsers struggle with canvases much bigger than this

/** The box around a set of things, with a margin. */
export function boundsOf(items: { x: number; y: number; w: number; h: number }[], pad = EXPORT_PAD): Rect | null {
  if (!items.length) return null;
  const x = Math.min(...items.map((i) => i.x)), y = Math.min(...items.map((i) => i.y));
  const r = Math.max(...items.map((i) => i.x + i.w)), b = Math.max(...items.map((i) => i.y + i.h));
  return { x: x - pad, y: y - pad, w: r - x + pad * 2, h: b - y + pad * 2 };
}

/** Requested sharpness, reduced if needed to keep the picture within MAX_SIDE pixels. */
export function exportScale(r: Rect, wanted: number): number {
  return Math.min(wanted, MAX_SIDE / Math.max(r.w, r.h));
}

/** A PDF page (mm) with the export's shape, fitting A4's longer side. */
export function pdfPage(r: Rect): { orientation: "portrait" | "landscape"; w: number; h: number } {
  const long = 297;
  const landscape = r.w >= r.h;
  const ratio = r.w / r.h;
  return landscape
    ? { orientation: "landscape", w: long, h: long / ratio }
    : { orientation: "portrait", w: long * ratio, h: long };
}
