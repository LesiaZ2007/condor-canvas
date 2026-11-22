import type { Vec } from "@/model/types";

export type Scale = { perPx: number; unit: string };

/** Distance between two points given as fractions of a natW × natH photo, in the photo's pixels. */
export function lengthPx(a: Vec, b: Vec, natW: number, natH: number): number {
  return Math.hypot((b.x - a.x) * natW, (b.y - a.y) * natH);
}

/** Angle at `v` between arms to `a` and `b`, in degrees (0–180), in true photo pixels. */
export function angleDeg(a: Vec, v: Vec, b: Vec, natW: number, natH: number): number {
  const ax = (a.x - v.x) * natW, ay = (a.y - v.y) * natH;
  const bx = (b.x - v.x) * natW, by = (b.y - v.y) * natH;
  const d = Math.hypot(ax, ay) * Math.hypot(bx, by);
  if (!d) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / d))) * 180) / Math.PI;
}

/** "This line is 40 mm" → a scale for every other line on the photo. */
export function calibrate(px: number, real: number, unit: string): Scale | null {
  if (!(px > 0) || !(real > 0) || !Number.isFinite(real)) return null;
  return { perPx: real / px, unit: unit.trim() || "units" };
}

export function formatLength(px: number, scale?: Scale | null): string {
  if (!scale) return `${Math.round(px)} px`;
  const v = px * scale.perPx;
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${scale.unit}`;
}

export const formatAngle = (deg: number) => `${deg.toFixed(1)}°`;
