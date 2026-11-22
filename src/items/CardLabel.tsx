"use client";
import type { ImageItem } from "@/model/types";

/** A label under, above, or tagged onto an image, in its own font, size, colour and background. */
export function CardLabel({ item }: { item: ImageItem }) {
  if (!item.label) return null;
  const s = item.labelStyle ?? {};
  const pos = s.pos ?? "below";
  return (
    <span className={`cc-label cc-label--${pos} cc-font-${s.font ?? "hand"} ${s.bg ? "cc-label--bg" : ""}`}
      style={{ fontSize: s.size ?? (s.font && s.font !== "hand" ? 14 : 20), color: s.color && s.color !== "auto" ? s.color : undefined, background: s.bg ?? undefined }}>
      {item.label}
    </span>
  );
}
