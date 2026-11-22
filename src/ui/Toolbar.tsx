"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { setTool, toolStore, useToolStore, type Tool, type ToolState } from "@/canvas/tools";
import { selStore } from "@/select/selectTool";
import { restyleSelection, type StylePatch } from "@/select/restyle";
import { reorderLayers, type LayerMove } from "@/select/layers";
import { apply, boardStore, useBoardStore } from "@/store/boardStore";
import type { ImageItem, InkChunk, LinkItem, TextFont, TextItem } from "@/model/types";
import { ColorPicker } from "./ColorPicker";
import { HL_PALETTE, INK_PALETTE } from "./colors";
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

export const STICKY_COLORS = ["#cfe6d4", "#cfe0f2", "#e2d6ef", "#f3e3b5", "#ecdcc0", "#ffffff", "#f4cdbd"];
const HL_STRENGTH = [{ v: 0.3, label: "Soft" }, { v: 0.55, label: "Strong" }];
const NIBS = [{ v: "fine" as const, label: "Fineliner" }, { v: "pen" as const, label: "Pen" }, { v: "brush" as const, label: "Brush" }];
const FONTS: { v: TextFont; label: string }[] = [
  { v: "sans", label: "Sans" }, { v: "serif", label: "Serif" }, { v: "hand", label: "Hand" }, { v: "mono", label: "Mono" },
];
const PANEL_TOOLS: Tool[] = ["pen", "highlighter", "sticky", "shape", "text"];

function Thickness({ value, min, max, step, color, opacity = 1, label = "Thickness", onChange }:
  { value: number; min: number; max: number; step: number; color: string; opacity?: number; label?: string; onChange: (v: number) => void }) {
  return (
    <div className="pb-popover__row pb-thick">
      <span className="pb-thick__preview" aria-hidden="true">
        <span style={{ height: Math.min(value, 36), background: color, opacity }} />
      </span>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function TextSize({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="pb-popover__row pb-thick">
      <span className="pb-thick__aa" aria-hidden="true" style={{ fontSize: Math.min(value, 30) }}>Aa</span>
      <input type="range" aria-label="Text size" min={11} max={48} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="pb-thick__num">{value}</span>
    </div>
  );
}

function Segmented<T extends string | number>({ options, value, onPick, label }:
  { options: { v: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="pb-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={o.v === value} onClick={() => onPick(o.v)}
          className={o.v === "serif" ? "pb-f-serif" : o.v === "hand" ? "pb-f-hand" : o.v === "mono" ? "pb-f-mono" : undefined}>{o.label}</button>
      ))}
    </div>
  );
}

function StickySwatches({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <div className="pb-popover__row">
      {STICKY_COLORS.map((c) => (
        <button key={c} className="pb-swatch pb-swatch--paper" aria-label={`Colour ${c}`} aria-pressed={c === value}
          style={{ ["--sw" as string]: c }} onClick={() => onPick(c)} />
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="pb-section"><span className="pb-section__title">{title}</span>{children}</div>;
}

/** Options for the active tool, or for what's selected when using Select. */
function StylePanel({ tool }: { tool: Tool }) {
  const st = useToolStore((s) => s);
  const sel = useStore(selStore, (s) => s.sel);
  const items = useBoardStore((s) => s.items);
  const set = (p: Partial<ToolState>) => toolStore.setState(p);

  if (tool === "select") {
    const picked = sel.itemIds.map((id) => items[id]).filter(Boolean);
    const strokes = sel.strokeRefs.flatMap((r) => (items[r.chunkId] as InkChunk | undefined)?.strokes.filter((s) => s.id === r.strokeId) ?? []);
    if (!picked.length && !strokes.length) return null;
    const restyle = (p: StylePatch) => apply(restyleSelection(selStore.getState().sel, boardStore.getState().items, p));
    const layer = (m: LayerMove) => apply(reorderLayers(selStore.getState().sel.itemIds, boardStore.getState().items, m));
    const stroke = strokes[0];
    const sticky = picked.find((i) => i.kind === "sticky");
    const text = picked.find((i): i is TextItem => i.kind === "text");
    const labelled = picked.length === 1 && (picked[0].kind === "link" || picked[0].kind === "image") ? picked[0] as LinkItem | ImageItem : null;
    return (
      <div className="pb-popover pb-popover--wide" role="dialog" aria-label="Selection style">
        {stroke && (
          <Section title="Ink">
            <ColorPicker palette={stroke.highlighter ? HL_PALETTE : INK_PALETTE} value={stroke.color} onPick={(c) => restyle({ inkColor: c })} />
            <Thickness value={stroke.size} min={stroke.highlighter ? 6 : 1} max={stroke.highlighter ? 40 : 16} step={0.5}
              color={stroke.color} opacity={stroke.highlighter ? stroke.opacity ?? 0.45 : 1} onChange={(v) => restyle({ inkSize: v })} />
          </Section>
        )}
        {text && (
          <Section title="Text">
            <Segmented label="Font" value={text.font ?? "sans"} options={FONTS} onPick={(v) => restyle({ textFont: v })} />
            <TextSize value={text.size ?? 15} onChange={(v) => restyle({ textSize: v })} />
            <ColorPicker palette={INK_PALETTE} value={text.color ?? "#2e2a26"} onPick={(c) => restyle({ textColor: c })} />
          </Section>
        )}
        {sticky?.kind === "sticky" && (
          <Section title="Sticky note">
            <StickySwatches value={sticky.color ?? STICKY_COLORS[0]} onPick={(c) => restyle({ stickyColor: c })} />
            <Segmented label="Lettering" value={sticky.font ?? "hand"} onPick={(v) => restyle({ stickyFont: v })}
              options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
          </Section>
        )}
        {labelled && <LabelField key={labelled.id} item={labelled} />}
        {picked.length > 0 && (
          <div className="pb-layers" role="group" aria-label="Layer">
            <button onClick={() => layer("back")}>To back</button>
            <button onClick={() => layer("backward")}>Backward</button>
            <button onClick={() => layer("forward")}>Forward</button>
            <button onClick={() => layer("front")}>To front</button>
          </div>
        )}
      </div>
    );
  }

  if (tool === "pen") return (
    <div className="pb-popover" role="dialog" aria-label="Pen options">
      <ColorPicker palette={INK_PALETTE} value={st.penColor} onPick={(c) => set({ penColor: c })} />
      <Thickness value={st.penSize} min={1} max={16} step={0.5} color={st.penColor} onChange={(v) => set({ penSize: v })} />
      <Segmented label="Nib" value={st.penNib} options={NIBS} onPick={(v) => set({ penNib: v })} />
      <label className="pb-switch">
        <input type="checkbox" checked={st.autoShapes} onChange={(e) => set({ autoShapes: e.target.checked })} />
        <span>Always snap shapes</span>
        <small>or hold the pen still at the end of a stroke</small>
      </label>
    </div>
  );
  if (tool === "highlighter") return (
    <div className="pb-popover" role="dialog" aria-label="Highlighter options">
      <ColorPicker palette={HL_PALETTE} value={st.hlColor} onPick={(c) => set({ hlColor: c })} />
      <Thickness value={st.hlSize} min={6} max={40} step={1} color={st.hlColor} opacity={st.hlOpacity} onChange={(v) => set({ hlSize: v })} />
      <Segmented label="Strength" value={st.hlOpacity} options={HL_STRENGTH} onPick={(v) => set({ hlOpacity: v })} />
    </div>
  );
  if (tool === "text") return (
    <div className="pb-popover" role="dialog" aria-label="Text options">
      <Segmented label="Font" value={st.textFont} options={FONTS} onPick={(v) => set({ textFont: v })} />
      <TextSize value={st.textSize} onChange={(v) => set({ textSize: v })} />
      <ColorPicker palette={INK_PALETTE} value={st.textColor} onPick={(c) => set({ textColor: c })} />
    </div>
  );
  if (tool === "shape") return (
    <div className="pb-popover" role="dialog" aria-label="Shape options">
      <Segmented label="Shape" value={st.shapeKind} onPick={(v) => set({ shapeKind: v })}
        options={[{ v: "rect", label: "Rectangle" }, { v: "ellipse", label: "Ellipse" }, { v: "line", label: "Line" }]} />
      <ColorPicker palette={INK_PALETTE} value={st.penColor} onPick={(c) => set({ penColor: c })} />
    </div>
  );
  if (tool === "sticky") return (
    <div className="pb-popover" role="dialog" aria-label="Sticky note options">
      <StickySwatches value={st.stickyColor} onPick={(c) => set({ stickyColor: c })} />
      <Segmented label="Lettering" value={st.stickyFont} onPick={(v) => set({ stickyFont: v })}
        options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
    </div>
  );
  return null;
}

function LabelField({ item }: { item: LinkItem | ImageItem }) {
  const [v, setV] = useState(item.label ?? "");
  const commit = () => {
    const cur = boardStore.getState().items[item.id] as LinkItem | ImageItem | undefined;
    if (!cur || (cur.label ?? "") === v.trim()) return;
    apply([{ t: "put", item: { ...cur, label: v.trim() || undefined } }]);
  };
  return (
    <label className="pb-labelfield">
      <span>Label</span>
      <input value={v} placeholder={item.kind === "link" ? "Name this link" : "Caption this image"} onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} onBlur={commit} />
    </label>
  );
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

  const dot = (t: Tool) => (t === "pen" ? st.penColor : t === "highlighter" ? st.hlColor : t === "sticky" ? st.stickyColor : t === "text" ? st.textColor : null);

  return (
    <div className="pb-toolbar" data-no-canvas>
      {(tool === "select" || popover) && <StylePanel tool={tool} />}
      <div className="pb-toolbar__pill" role="toolbar" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t.tool} className="pb-tool" aria-label={t.label}
            title={`${t.label} (${t.key.toUpperCase()})${PANEL_TOOLS.includes(t.tool) ? ". Tap again for options" : ""}`}
            aria-pressed={tool === t.tool} onClick={() => pick(t.tool)}>
            {t.icon}
            {dot(t.tool) && <i className="pb-tool__dot" style={{ background: dot(t.tool)! }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
