"use client";
import type { FrameItem } from "@/model/types";

/** A named area: a quiet outline with its name on a tab at the top-left. */
export function AreaView({ item }: { item: FrameItem }) {
  const c = item.color && item.color !== "auto" ? item.color : undefined;
  return (
    <div className="cc-area" style={c ? { ["--cc-area" as string]: c } : undefined}>
      <span className="cc-area__tag">{item.name}</span>
    </div>
  );
}
