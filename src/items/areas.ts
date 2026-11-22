import type { Camera, FrameItem, Item, Rect, Vec } from "@/model/types";
import { clampZoom } from "@/canvas/camera";

export const AREA_TAG_H = 28;

/** The area itself is picked only by its outline or its name tag, so things inside stay clickable. */
export function areaHit(f: FrameItem, p: Vec, tol: number): boolean {
  const tagW = Math.max(80, f.name.length * 8 + 28);
  if (p.x >= f.x && p.x <= f.x + tagW && p.y >= f.y - AREA_TAG_H && p.y <= f.y) return true;
  const inX = p.x >= f.x - tol && p.x <= f.x + f.w + tol;
  const inY = p.y >= f.y - tol && p.y <= f.y + f.h + tol;
  if (!inX || !inY) return false;
  const nearV = Math.abs(p.x - f.x) <= tol || Math.abs(p.x - (f.x + f.w)) <= tol;
  const nearH = Math.abs(p.y - f.y) <= tol || Math.abs(p.y - (f.y + f.h)) <= tol;
  return nearV || nearH;
}

/** Ids of the things fully inside an area (same tab), which move along with it. */
export function containedIn(f: FrameItem, items: Record<string, Item>): string[] {
  return Object.values(items)
    .filter((i) => i.id !== f.id && i.tabId === f.tabId && i.kind !== "arrow"
      && i.x >= f.x && i.y >= f.y && i.x + i.w <= f.x + f.w && i.y + i.h <= f.y + f.h)
    .map((i) => i.id);
}

/** A camera showing the whole rect, centred, with a margin. */
export function fitCamera(r: Rect, viewW: number, viewH: number, margin = 60): Camera {
  const zoom = clampZoom(Math.min((viewW - margin * 2) / Math.max(r.w, 1), (viewH - margin * 2) / Math.max(r.h, 1)));
  return { zoom, x: r.x + r.w / 2 - viewW / zoom / 2, y: r.y + r.h / 2 - viewH / zoom / 2 };
}

export function areasOf(tabId: string, items: Record<string, Item>): FrameItem[] {
  return Object.values(items)
    .filter((i): i is FrameItem => i.kind === "frame" && i.tabId === tabId)
    .sort((a, b) => a.name.localeCompare(b.name));
}
