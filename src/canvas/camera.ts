import type { Camera, Rect, Vec } from "@/model/types";

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 8;

export function screenToWorld(c: Camera, p: Vec): Vec {
  return { x: c.x + p.x / c.zoom, y: c.y + p.y / c.zoom };
}

export function worldToScreen(c: Camera, p: Vec): Vec {
  return { x: (p.x - c.x) * c.zoom, y: (p.y - c.y) * c.zoom };
}

export function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

/** Zoom by `factor` keeping the world point under `screenPt` fixed. */
export function zoomAt(c: Camera, screenPt: Vec, factor: number): Camera {
  const zoom = clampZoom(c.zoom * factor);
  const anchor = screenToWorld(c, screenPt);
  return { zoom, x: anchor.x - screenPt.x / zoom, y: anchor.y - screenPt.y / zoom };
}

export function viewportWorldRect(c: Camera, w: number, h: number): Rect {
  return { x: c.x, y: c.y, w: w / c.zoom, h: h / c.zoom };
}
