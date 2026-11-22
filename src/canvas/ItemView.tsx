"use client";
import { memo } from "react";
import type { Item } from "@/model/types";

/** Positions an item in world space; each kind's view is filled in by its own task. */
export const ItemView = memo(function ItemView({ item }: { item: Item; zoom: number }) {
  return (
    <div className={`pb-item pb-item--${item.kind}`} data-item-id={item.id}
      style={{ left: item.x, top: item.y, width: item.w, height: item.h, zIndex: item.z, rotate: item.rot ? `${item.rot}deg` : undefined }} />
  );
});
