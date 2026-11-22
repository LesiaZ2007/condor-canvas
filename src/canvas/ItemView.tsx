"use client";
import { memo, type ReactNode } from "react";
import { useStore } from "zustand";
import { arrivalStore, ARRIVAL_MS } from "@/sync/arrivals";
import type { Item } from "@/model/types";
import { InkView } from "@/ink/InkView";
import { tiltFor } from "@/ui/format";
import { ImageCard } from "@/items/ImageCard";
import { LinkCard } from "@/items/LinkCard";
import { Sticky, TextNote } from "@/items/TextNote";
import "@/items/noteTools";
import { ArrowView, ShapeView } from "@/items/ShapeArrow";
import { AreaView } from "@/items/AreaView";

function body(item: Item): ReactNode {
  switch (item.kind) {
    case "ink": return <InkView chunk={item} />;
    case "image": return <ImageCard item={item} />;
    case "link": return <LinkCard item={item} />;
    case "text": return <TextNote item={item} />;
    case "sticky": return <Sticky item={item} />;
    case "shape": return <ShapeView item={item} />;
    case "frame": return <AreaView item={item} />;
    default: return null;
  }
}

const turn = (item: Item, hand: boolean) => {
  const r = (item.rot || 0) + (hand && item.kind === "image" ? tiltFor(item.id, 1.6) : 0);
  return r ? `${r}deg` : undefined;
};

/** Positions an item in world space and renders its kind. */
export const ItemView = memo(function ItemView({ item, hand = true, layer }: { item: Item; hand?: boolean; layer?: number }) {
  const zIndex = layer ?? Math.round(item.z);
  // just arrived from another device: a soft ring that fades out
  const arrivedAt = useStore(arrivalStore, (s) => s.items[item.id]);
  const fresh = arrivedAt !== undefined && Date.now() - arrivedAt < ARRIVAL_MS && item.kind !== "ink";
  if (item.kind === "arrow") {
    return <div className="pb-item pb-item--arrow" data-item-id={item.id} style={{ left: 0, top: 0, zIndex }}><ArrowView item={item} hand={hand} /></div>;
  }
  return (
    <div className={`pb-item pb-item--${item.kind}`} data-item-id={item.id}
      style={{ left: item.x, top: item.y, width: item.w, height: item.h, zIndex, rotate: turn(item, hand) }}>
      {body(item)}
      {fresh && <i key={arrivedAt} className="pb-arrived" aria-hidden />}
    </div>
  );
});
