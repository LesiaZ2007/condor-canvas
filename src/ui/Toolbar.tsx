"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { setTool, toolStore, useToolStore, type Tool } from "@/canvas/tools";
import { selStore } from "@/select/selectTool";
import { restyleSelection, type StylePatch } from "@/select/restyle";
import { apply, boardStore, useBoardStore } from "@/store/boardStore";
import type { InkChunk } from "@/model/types";
import {
  IconArrow, IconEraser, IconHighlighter, IconImage, IconPen, IconSelect, IconShape, IconSticky, IconText,
} from "./icons";

const TOOLS: { tool: Tool; label: string; key: string; icon: ReactNode }[] = [
  { tool: "select", label: "Select", key: "v", icon: <IconSelect /> },
  { tool: "pen", label: "Pen", key: "p", icon: <IconPen /> },
  { tool: "highlighter", label: "Highlighter", key: "h", icon: <IconHighlighter /> },
  { tool: "eraser", label: "Eraser", key: "e", icon: <IconEraser /> },
  { tool: "text", label: "Text", key: "t", icon: <IconText /> },
  { tool: "sticky", label: "Sticky note", key: "s", icon: <IconSticky /> },
  { tool: "shape", label: "Shape", key: "r", icon: <IconShape /> },
  { tool: "arrow", label: "Arrow", key: "a", icon: <IconArrow /> },
  { tool: "image", label: "Image", key: "i", icon: <IconImage /> },
];

export const PEN_COLORS = ["#24407a", "#2e2a26", "#b4573a", "#3d7a5c", "#a8323e"];
export const HL_COLORS = ["#f4b49c", "#bfe0c7", "#b9d3ef", "#dccbf0"];
export const STICKY_COLORS = [
  { c: "#f4cdbd", name: "Coral" }, { c: "#cfe6d4", name: "Sage" }, { c: "#cfe0f2", name: "Sky" },
  { c: "#e2d6ef", name: "Lilac" }, { c: "#ecdcc0", name: "Sand" }, { c: "#ffffff", name: "Paper" },
];
const HL_STRENGTH = [{ v: 0.3, label: "Soft" }, { v: 0.55, label: "Strong" }];
const PANEL_TOOLS: Tool[] = ["pen", "highlighter", "sticky", "shape"];

function Swatches({ colors, value, onPick, custom = true }: { colors: string[]; value: string; onPick: (c: string) => void; custom?: boolean }) {
  const isCustom = !colors.includes(value);
  return (
    <div className="pb-popover__row">
      {colors.map((c) => (
        <button key={c} className="pb-swatch" aria-label={`Colour ${c}`} aria-pressed={c === value}
          style={{ ["--sw" as string]: c }} onClick={() => onPick(c)} />
      ))}
      {custom && (
        <label className="pb-swatch pb-swatch--custom" aria-pressed={isCustom} title="Any colour"
          style={{ ["--sw" as string]: isCustom ? value : "transparent" }}>
          <input type="color" aria-label="Pick any colour" value={value} onChange={(e) => onPick(e.target.value)} />
        </label>
      )}
    </div>
  );
}

function Thickness({ value, min, max, step, color, opacity = 1, onChange }:
  { value: number; min: number; max: number; step: number; color: string; opacity?: number; onChange: (v: number) => void }) {
  return (
    <div className="pb-popover__row pb-thick">
      <span className="pb-thick__preview" aria-hidden="true">
        <span style={{ height: value, background: color, opacity }} />
      </span>
      <input type="range" aria-label="Thickness" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Segmented<T extends string | number>({ options, value, onPick, label }:
  { options: { v: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="pb-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={o.v === value} onClick={() => onPick(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Options for the active drawing tool, or for what's selected when using Select. */
function StylePanel({ tool }: { tool: Tool }) {
  const st = useToolStore((s) => s);
  const sel = useStore(selStore, (s) => s.sel);
  const items = useBoardStore((s) => s.items);
  const set = (p: Partial<typeof st>) => toolStore.setState(p);

  if (tool === "select") {
    const stickies = sel.itemIds.map((id) => items[id]).filter((i) => i?.kind === "sticky");
    const strokes = sel.strokeRefs.flatMap((r) => (items[r.chunkId] as InkChunk | undefined)?.strokes.filter((s) => s.id === r.strokeId) ?? []);
    if (!stickies.length && !strokes.length) return null;
    const restyle = (p: StylePatch) => apply(restyleSelection(selStore.getState().sel, boardStore.getState().items, p));
    const first = strokes[0];
    const firstSticky = stickies[0];
    return (
      <div className="pb-popover" role="dialog" aria-label="Selection style">
        {first && (
          <>
            <Swatches colors={first.highlighter ? HL_COLORS : PEN_COLORS} value={first.color} onPick={(c) => restyle({ inkColor: c })} />
            <Thickness value={first.size} min={first.highlighter ? 6 : 1} max={first.highlighter ? 40 : 16} step={0.5}
              color={first.color} opacity={first.highlighter ? first.opacity ?? 0.45 : 1} onChange={(v) => restyle({ inkSize: v })} />
          </>
        )}
        {firstSticky?.kind === "sticky" && (
          <>
            <Swatches colors={STICKY_COLORS.map((x) => x.c)} value={firstSticky.color ?? STICKY_COLORS[0].c} custom={false}
              onPick={(c) => restyle({ stickyColor: c })} />
            <Segmented label="Lettering" value={firstSticky.font ?? "hand"} onPick={(v) => restyle({ stickyFont: v })}
              options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
          </>
        )}
      </div>
    );
  }

  if (tool === "pen") return (
    <div className="pb-popover" role="dialog" aria-label="Pen options">
      <Swatches colors={PEN_COLORS} value={st.penColor} onPick={(c) => set({ penColor: c })} />
      <Thickness value={st.penSize} min={1} max={16} step={0.5} color={st.penColor} onChange={(v) => set({ penSize: v })} />
    </div>
  );
  if (tool === "highlighter") return (
    <div className="pb-popover" role="dialog" aria-label="Highlighter options">
      <Swatches colors={HL_COLORS} value={st.hlColor} onPick={(c) => set({ hlColor: c })} />
      <Thickness value={st.hlSize} min={6} max={40} step={1} color={st.hlColor} opacity={st.hlOpacity} onChange={(v) => set({ hlSize: v })} />
      <Segmented label="Strength" value={st.hlOpacity} options={HL_STRENGTH} onPick={(v) => set({ hlOpacity: v })} />
    </div>
  );
  if (tool === "shape") return (
    <div className="pb-popover" role="dialog" aria-label="Shape options">
      <Segmented label="Shape" value={st.shapeKind} onPick={(v) => set({ shapeKind: v })}
        options={[{ v: "rect", label: "Rectangle" }, { v: "ellipse", label: "Ellipse" }, { v: "line", label: "Line" }]} />
      <Swatches colors={PEN_COLORS} value={st.penColor} onPick={(c) => set({ penColor: c })} />
    </div>
  );
  if (tool === "sticky") return (
    <div className="pb-popover" role="dialog" aria-label="Sticky note options">
      <Swatches colors={STICKY_COLORS.map((x) => x.c)} value={st.stickyColor} custom={false} onPick={(c) => set({ stickyColor: c })} />
      <Segmented label="Lettering" value={st.stickyFont} onPick={(v) => set({ stickyFont: v })}
        options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
    </div>
  );
  return null;
}

export function Toolbar({ onImage }: { onImage?: () => void }) {
  const tool = useToolStore((s) => s.tool);
  const st = useToolStore((s) => s);
  const [popover, setPopover] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable='true'], [contenteditable='plaintext-only']")) return;
      const t = TOOLS.find((x) => x.key === e.key.toLowerCase());
      if (t) pick(t.tool);
      if (e.key === "Escape") setPopover(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function pick(t: Tool) {
    if (t === "image") { onImage?.(); return; }
    if (t === tool && PANEL_TOOLS.includes(t)) { setPopover((p) => !p); return; }
    setPopover(false);
    setTool(t);
  }

  const dot = (t: Tool) => (t === "pen" ? st.penColor : t === "highlighter" ? st.hlColor : t === "sticky" ? st.stickyColor : null);

  return (
    <div className="pb-toolbar" data-no-canvas>
      {(tool === "select" || popover) && <StylePanel tool={tool} />}
      <div className="pb-toolbar__pill" role="toolbar" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t.tool} className="pb-tool" aria-label={t.label}
            title={`${t.label} (${t.key.toUpperCase()})${PANEL_TOOLS.includes(t.tool) ? " — tap again for options" : ""}`}
            aria-pressed={tool === t.tool} onClick={() => pick(t.tool)}>
            {t.icon}
            {dot(t.tool) && <i className="pb-tool__dot" style={{ background: dot(t.tool)! }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
