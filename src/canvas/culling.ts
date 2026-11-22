import type { Item, Rect } from "@/model/types";

export function visibleItems<T extends Pick<Item, "x" | "y" | "w" | "h">>(items: T[], view: Rect, margin = 200): T[] {
  const l = view.x - margin, t = view.y - margin, r = view.x + view.w + margin, b = view.y + view.h + margin;
  return items.filter((i) => i.x < r && i.x + i.w > l && i.y < b && i.y + i.h > t);
}
