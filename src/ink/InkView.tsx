"use client";
import { memo } from "react";
import type { InkChunk } from "@/model/types";
import { pathOf } from "./pathCache";
import { paint } from "@/ui/colors";


export const InkView = memo(function InkView({ chunk }: { chunk: InkChunk }) {
  const hl = chunk.strokes.some((s) => s.highlighter);
  return (
    <svg className={hl ? "pb-hl" : undefined} width={chunk.w} height={chunk.h}
      viewBox={`${chunk.x} ${chunk.y} ${chunk.w} ${chunk.h}`} style={{ overflow: "visible", display: "block" }}>
      {chunk.strokes.map((s) => <path key={s.id} d={pathOf(s)} style={{ fill: paint(s.color) }} fillOpacity={s.highlighter ? s.opacity ?? 0.45 : 1} />)}
    </svg>
  );
});
