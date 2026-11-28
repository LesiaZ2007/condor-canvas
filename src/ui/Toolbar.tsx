"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { setTool, toolStore, useToolStore, type Tool, type ToolState } from "@/canvas/tools";
import { selStore } from "@/select/selectTool";
import { restyleSelection, type StylePatch } from "@/select/restyle";
import { reorderLayers, type LayerMove } from "@/select/layers";
import { apply, boardStore, sealHistory, useBoardStore } from "@/store/boardStore";
import type { ImageItem, InkChunk, LabelStyle, LinkItem, ShapeItem, ShapeKind, TextItem } from "@/model/types";
import { rotatable } from "@/select/rotate";
import { FontPicker } from "./FontPicker";
import { isTyping } from "@/input/typing";
import { ColorPicker } from "./ColorPicker";
import { HL_PALETTE, INK_PALETTE, paint } from "./colors";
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
  { tool: "image", label: "Image or PDF", key: "i", icon: <IconImage /> },
];

export const STICKY_COLORS = ["#cfe6d4", "#cfe0f2", "#e2d6ef", "#f3e3b5", "#ecdcc0", "#ffffff", "#f4cdbd"];
const HL_STRENGTH = [{ v: 0.3, label: "Soft" }, { v: 0.55, label: "Strong" }];
const NIBS = [{ v: "fine" as const, label: "Fineliner" }, { v: "pen" as const, label: "Pen" }, { v: "brush" as const, label: "Brush" }];
const PANEL_TOOLS: Tool[] = ["pen", "highlighter", "sticky", "shape", "text"];

export function Thickness({ value, min, max, step, color, opacity = 1, label = "Thickness", onChange }:
  { value: number; min: number; max: number; step: number; color: string; opacity?: number; label?: string; onChange: (v: number) => void }) {
  return (
    <div className="cc-popover__row cc-thick">
      <span className="cc-thick__preview" aria-hidden="true">
        <span style={{ height: Math.min(value, 36), background: paint(color), opacity }} />
      </span>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function TextSize({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="cc-popover__row cc-thick">
      <span className="cc-thick__aa" aria-hidden="true" style={{ fontSize: Math.min(value, 30) }}>Aa</span>
      <input type="range" aria-label="Text size" min={11} max={48} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="cc-thick__num">{value}</span>
    </div>
  );
}

export function Segmented<T extends string | number>({ options, value, onPick, label }:
  { options: { v: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="cc-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={o.v === value} onClick={() => onPick(o.v)}
          className={o.v === "serif" ? "cc-f-serif" : o.v === "hand" ? "cc-f-hand" : o.v === "mono" ? "cc-f-mono" : undefined}>{o.label}</button>
      ))}
    </div>
  );
}

export function StickySwatches({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <div className="cc-popover__row">
      {STICKY_COLORS.map((c) => (
        <button key={c} className="cc-swatch cc-swatch--paper" aria-label={`Colour ${c}`} aria-pressed={c === value}
          style={{ ["--sw" as string]: c }} onClick={() => onPick(c)} />
      ))}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="cc-section"><span className="cc-section__title">{title}</span>{children}</div>;
}

/** Options for the active tool, or for what's selected when using Select. */
function StylePanel({ tool }: { tool: Tool }) {
  const st = useToolStore((s) => s);
  const sel = useStore(selStore, (s) => s.sel);
  const items = useBoardStore((s) => s.items);
  const set = (p: Partial<ToolState>) => toolStore.setState(p);

  if (tool === "select") return null; // selection options float next to the selection (SelectionBar)

  if (tool === "pen") return (
    <div className="cc-popover" role="dialog" aria-label="Pen options">
      <ColorPicker palette={INK_PALETTE} value={st.penColor} onPick={(c) => set({ penColor: c })} />
      <Thickness value={st.penSize} min={1} max={16} step={0.5} color={st.penColor} onChange={(v) => set({ penSize: v })} />
      <Segmented label="Nib" value={st.penNib} options={NIBS} onPick={(v) => set({ penNib: v })} />
      <label className="cc-switch">
        <input type="checkbox" checked={st.autoShapes} onChange={(e) => set({ autoShapes: e.target.checked })} />
        <span>Always snap shapes</span>
        <small>or hold the pen still at the end of a stroke</small>
      </label>
    </div>
  );
  if (tool === "highlighter") return (
    <div className="cc-popover" role="dialog" aria-label="Highlighter options">
      <ColorPicker palette={HL_PALETTE} value={st.hlColor} onPick={(c) => set({ hlColor: c })} />
      <Thickness value={st.hlSize} min={6} max={40} step={1} color={st.hlColor} opacity={st.hlOpacity} onChange={(v) => set({ hlSize: v })} />
      <Segmented label="Strength" value={st.hlOpacity} options={HL_STRENGTH} onPick={(v) => set({ hlOpacity: v })} />
    </div>
  );
  if (tool === "text") return (
    <div className="cc-popover" role="dialog" aria-label="Text options">
      <FontPicker value={st.textFont} onPick={(v) => set({ textFont: v })} />
      <TextSize value={st.textSize} onChange={(v) => set({ textSize: v })} />
      <span className="cc-sub">Colour</span>
      <ColorPicker palette={INK_PALETTE} value={st.textColor} onPick={(c) => set({ textColor: c })} />
    </div>
  );
  if (tool === "shape") return (
    <div className="cc-popover cc-popover--wide" role="dialog" aria-label="Shape options">
      <ShapeGrid value={st.shapeKind} onPick={(v) => set({ shapeKind: v })} />
      <ShapeStyle stroke={st.penColor} fill={st.shapeFill} width={st.shapeWidth} dash={st.shapeDash}
        onChange={(p) => set({
          ...(p.shapeStroke !== undefined ? { penColor: p.shapeStroke } : {}),
          ...(p.shapeFill !== undefined ? { shapeFill: p.shapeFill } : {}),
          ...(p.shapeWidth !== undefined ? { shapeWidth: p.shapeWidth } : {}),
          ...(p.shapeDash !== undefined ? { shapeDash: p.shapeDash } : {}),
        })} />
    </div>
  );
  if (tool === "sticky") return (
    <div className="cc-popover" role="dialog" aria-label="Sticky note options">
      <StickySwatches value={st.stickyColor} onPick={(c) => set({ stickyColor: c })} />
      <Segmented label="Lettering" value={st.stickyFont} onPick={(v) => set({ stickyFont: v })}
        options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
    </div>
  );
  return null;
}

export const FILLS = ["#ffffff", "#f5f2ed", "#cfe6d4", "#cfe0f2", "#e2d6ef", "#f3e3b5", "#f5c6d8", "#2e2a26"];

/** No background, or one of a few soft fills. */
export function FillPicker({ value, onPick, label = "Background" }: { value: string | null | undefined; onPick: (c: string | null) => void; label?: string }) {
  return (
    <div className="cc-popover__row cc-fill" role="radiogroup" aria-label={label}>
      <button role="radio" aria-checked={!value} className="cc-swatch cc-swatch--none" aria-label="No background" onClick={() => onPick(null)} />
      {FILLS.map((c) => (
        <button key={c} role="radio" aria-checked={c === value} className="cc-swatch cc-swatch--paper" aria-label={`Background ${c}`}
          style={{ ["--sw" as string]: c }} onClick={() => onPick(c)} />
      ))}
    </div>
  );
}

const SHAPES: { v: ShapeKind | "area"; label: string; d: ReactNode }[] = [
  { v: "rect", label: "Rectangle", d: <rect x="3" y="5" width="16" height="12" rx="1" /> },
  { v: "round", label: "Rounded", d: <rect x="3" y="5" width="16" height="12" rx="4" /> },
  { v: "ellipse", label: "Ellipse", d: <ellipse cx="11" cy="11" rx="8" ry="6" /> },
  { v: "triangle", label: "Triangle", d: <path d="M11 4 19 18H3z" /> },
  { v: "diamond", label: "Diamond", d: <path d="M11 3l8 8-8 8-8-8z" /> },
  { v: "hexagon", label: "Hexagon", d: <path d="M7 4h8l4 7-4 7H7l-4-7z" /> },
  { v: "star", label: "Star", d: <path d="M11 3l2.4 5 5.4.6-4 3.7 1.1 5.4L11 15l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" /> },
  { v: "bubble", label: "Speech bubble", d: <path d="M5 4h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3v-3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /> },
  { v: "line", label: "Line", d: <path d="M4 18 18 4" /> },
  { v: "area", label: "Named area", d: <><path d="M3 7V5a1 1 0 0 1 1-1h3M15 4h3a1 1 0 0 1 1 1v2M19 15v2a1 1 0 0 1-1 1h-3M7 18H4a1 1 0 0 1-1-1v-2" /><path d="M7 9.5h6" /></> },
];

function ShapeGrid({ value, onPick }: { value: ShapeKind | "area"; onPick: (v: ShapeKind | "area") => void }) {
  return (
    <div className="cc-shapes" role="radiogroup" aria-label="Shape">
      {SHAPES.map((s) => (
        <button key={s.v} role="radio" aria-checked={s.v === value} aria-label={s.label} title={s.label} onClick={() => onPick(s.v)}>
          <svg viewBox="0 0 22 22" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{s.d}</svg>
        </button>
      ))}
    </div>
  );
}

export function ShapeStyle({ stroke, fill, width, dash, onChange }:
  { stroke: string; fill: string | null; width: number; dash: boolean; onChange: (p: StylePatch) => void }) {
  return (
    <>
      <Section title="Outline">
        <ColorPicker palette={INK_PALETTE} value={stroke} onPick={(c) => onChange({ shapeStroke: c })} />
        <Thickness value={width} min={1} max={12} step={0.5} color={stroke} onChange={(v) => onChange({ shapeWidth: v })} />
        <Segmented label="Line style" value={dash ? "dash" : "solid"} onPick={(v) => onChange({ shapeDash: v === "dash" })}
          options={[{ v: "solid", label: "Solid" }, { v: "dash", label: "Dashed" }]} />
      </Section>
      <Section title="Fill"><FillPicker value={fill} label="Fill" onPick={(c) => onChange({ shapeFill: c })} /></Section>
    </>
  );
}

export function AngleControl({ id }: { id: string }) {
  const it = useBoardStore((s) => s.items[id]);
  if (!it) return null;
  const set = (rot: number) => apply([{ t: "put", item: { ...boardStore.getState().items[id], rot } }], { mergeKey: `rot:${id}` });
  return (
    <div className="cc-popover__row cc-thick">
      <span className="cc-thick__aa" aria-hidden="true" style={{ fontSize: 13 }}>{Math.round(it.rot || 0)}°</span>
      <input type="range" aria-label="Angle" min={-180} max={180} step={1} value={Math.round(it.rot || 0)}
        onChange={(e) => set(Number(e.target.value))} onPointerUp={() => sealHistory()} />
      <button className="cc-mini" onClick={() => { set(0); sealHistory(); }}>Straighten</button>
    </div>
  );
}

const LABEL_POS =[{ v: "below" as const, label: "Below" }, { v: "above" as const, label: "Above" }, { v: "tag" as const, label: "Tag" }];

export function LabelField({ item }: { item: LinkItem | ImageItem }) {
  const [v, setV] = useState(item.label ?? "");
  const live = useBoardStore((s) => s.items[item.id]) as LinkItem | ImageItem | undefined;
  const style: LabelStyle = live?.labelStyle ?? {};
  const put = (patch: Partial<LinkItem | ImageItem>) => {
    const cur = boardStore.getState().items[item.id] as LinkItem | ImageItem | undefined;
    if (cur) apply([{ t: "put", item: { ...cur, ...patch } as LinkItem | ImageItem }]);
  };
  const commit = () => { if ((live?.label ?? "") !== v.trim()) put({ label: v.trim() || undefined }); };
  const setStyle = (p: Partial<LabelStyle>) => put({ labelStyle: { ...style, ...p } });
  return (
    <Section title="Label">
      <input className="cc-labelfield" value={v} placeholder={item.kind === "link" ? "Name this link" : "Caption this image"}
        onChange={(e) => setV(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      {live?.label && (
        <>
          {item.kind === "image" && <Segmented label="Label position" value={style.pos ?? "below"} options={LABEL_POS} onPick={(p) => setStyle({ pos: p })} />}
          <FontPicker value={style.font ?? "hand"} onPick={(f) => setStyle({ font: f })} />
          <TextSize value={style.size ?? (style.font && style.font !== "hand" ? 14 : 20)} onChange={(s) => setStyle({ size: s })} />
          <span className="cc-sub">Colour</span>
          <ColorPicker palette={INK_PALETTE} value={style.color ?? "auto"} onPick={(c) => setStyle({ color: c })} />
          <span className="cc-sub">Background</span>
          <FillPicker value={style.bg} onPick={(c) => setStyle({ bg: c ?? undefined })} />
        </>
      )}
    </Section>
  );
}

export function Toolbar({ onImage }: { onImage?: () => void }) {
  const tool = useToolStore((s) => s.tool);
  const st = useToolStore((s) => s);
  const [popover, setPopover] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTyping(e.target)) return;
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
    <div className="cc-toolbar" data-no-canvas>
      {(tool === "select" || popover) && <StylePanel tool={tool} />}
      <div className="cc-toolbar__pill" role="toolbar" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t.tool} className="cc-tool" aria-label={t.label}
            title={`${t.label} (${t.key.toUpperCase()})${PANEL_TOOLS.includes(t.tool) ? ". Tap again for options" : ""}`}
            aria-pressed={tool === t.tool} onClick={() => pick(t.tool)}>
            {t.icon}
            <kbd className="cc-tool__key" aria-hidden="true">{t.key.toUpperCase()}</kbd>
            {dot(t.tool) && <i className="cc-tool__dot" style={{ background: paint(dot(t.tool)) }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
