import type { ImageItem, Rect, Vec } from "@/model/types";

export const DETAIL_GAP = 28;
const MIN_W = 220, MAX_W = 480;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A dragged box (screen points over a w×h picture) as fractions of the picture. */
export function normRect(a: Vec, b: Vec, box: { w: number; h: number }): Rect {
  const x1 = clamp01(Math.min(a.x, b.x) / box.w), x2 = clamp01(Math.max(a.x, b.x) / box.w);
  const y1 = clamp01(Math.min(a.y, b.y) / box.h), y2 = clamp01(Math.max(a.y, b.y) / box.h);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Fractions → whole pixels of the stored picture, at least 1×1 and inside it. */
export function pixelCrop(n: Rect, natW: number, natH: number): Rect {
  const x = Math.min(natW - 1, Math.round(n.x * natW)), y = Math.min(natH - 1, Math.round(n.y * natH));
  return { x, y, w: Math.max(1, Math.min(natW - x, Math.round(n.w * natW))), h: Math.max(1, Math.min(natH - y, Math.round(n.h * natH))) };
}

/** The new card: beside its photo, shown at a readable size, linked back to the photo. */
export function detailItem(src: ImageItem, px: Rect, id: string, z: number): ImageItem {
  const shownOnPhoto = (px.w / src.naturalW) * src.w;
  const w = Math.round(Math.min(MAX_W, Math.max(MIN_W, shownOnPhoto * 1.5)));
  const h = Math.round(w * (px.h / px.w));
  return {
    id, tabId: src.tabId, kind: "image", blobKey: `crop-${id}`, naturalW: px.w, naturalH: px.h, sourceId: src.id,
    x: src.x + src.w + DETAIL_GAP, y: src.y, w, h, z, rot: 0, updatedAt: Date.now(),
    frame: src.frame, frameColor: src.frameColor, radius: src.radius,
  };
}
