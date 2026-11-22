"use client";
import { memo, type ReactNode } from "react";
import type { Item } from "@/model/types";
import { InkView } from "@/ink/InkView";
import { ImageCard } from "@/items/ImageCard";
import { LinkCard } from "@/items/LinkCard";

function body(item: Item): ReactNode {
  switch (item.kind) {
    case "ink": return <InkView chunk={item} />;
    case "image": return <ImageCard item={item} />;
    case "link": return <LinkCard item={item} />;
    default: return null;
  }
}

/** Positions an item in world space and renders its kind. */
export const ItemView = memo(function ItemView({ item }: { item: Item; zoom: number }) {
  return (
    <div className={`pb-item pb-item--${item.kind}`} data-item-id={item.id}
      style={{ left: item.x, top: item.y, width: item.w, height: item.h, zIndex: item.z, rotate: item.rot ? `${item.rot}deg` : undefined }}>
      {body(item)}
    </div>
  );
});
