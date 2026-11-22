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
  { tool: "image", label: "Image", key: "i", icon: <IconImage /> },
];

export const STICKY_COLORS = ["#cfe6d4", "#cfe0f2", "#e2d6ef", "#f3e3b5", "#ecdcc0", "#ffffff", "#f4cdbd"];
const HL_STRENGTH = [{ v: 0.3, label: "Soft" }, { v: 0.55, label: "Strong" }];
const NIBS = [{ v: "fine" as const, label: "Fineliner" }, { v: "pen" as const, label: "Pen" }, { v: "brush" as const, label: "Brush" }];
const PANEL_TOOLS: Tool[] = ["pen", "highlighter", "sticky", "shape", "text"];

function Thickness({ value, min, max, step, color, opacity = 1, label = "Thickness", onChange }:
  { value: number; min: number; max: number; step: number; color: string; opacity?: number; label?: string; onChange: (v: number) => void }) {
  return (
    <div className="pb-popover__row pb-thick">
      <span className="pb-thick__preview" aria-hidden="true">
        <span style={{ height: Math.min(value, 36), background: paint(color), opacity }} />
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
    const shape = picked.find((i): i is ShapeItem => i.kind === "shape");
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
            <FontPicker value={text.font ?? "sans"} onPick={(v) => restyle({ textFont: v })} />
            <TextSize value={text.size ?? 15} onChange={(v) => restyle({ textSize: v })} />
            <span className="pb-sub">Colour</span>
            <ColorPicker palette={INK_PALETTE} value={text.color ?? "auto"} onPick={(c) => restyle({ textColor: c })} />
            <span className="pb-sub">Background</span>
            <FillPicker value={text.bg} onPick={(c) => restyle({ textBg: c })} />
          </Section>
        )}
        {sticky?.kind === "sticky" && (
          <Section title="Sticky note">
            <StickySwatches value={sticky.color ?? STICKY_COLORS[0]} onPick={(c) => restyle({ stickyColor: c })} />
            <Segmented label="Lettering" value={sticky.font ?? "hand"} onPick={(v) => restyle({ stickyFont: v })}
              options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
          </Section>
        )}
        {shape && (
          <ShapeStyle stroke={shape.stroke} fill={shape.fill} width={shape.strokeWidth ?? 2} dash={!!shape.dash} onChange={restyle} />
        )}
        {labelled && <LabelField key={labelled.id} item={labelled} />}
        {picked.length === 1 && rotatable(picked[0]) && <Section title="Angle"><AngleControl id={picked[0].id} /></Section>}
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
      <FontPicker value={st.textFont} onPick={(v) => set({ textFont: v })} />
      <TextSize value={st.textSize} onChange={(v) => set({ textSize: v })} />
      <span className="pb-sub">Colour</span>
      <ColorPicker palette={INK_PALETTE} value={st.textColor} onPick={(c) => set({ textColor: c })} />
    </div>
  );
  if (tool === "shape") return (
    <div className="pb-popover pb-popover--wide" role="dialog" aria-label="Shape options">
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
    <div className="pb-popover" role="dialog" aria-label="Sticky note options">
      <StickySwatches value={st.stickyColor} onPick={(c) => set({ stickyColor: c })} />
      <Segmented label="Lettering" value={st.stickyFont} onPick={(v) => set({ stickyFont: v })}
        options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
    </div>
  );
  return null;
}

export const FILLS = ["#ffffff", "#f5f2ed", "#cfe6d4", "#cfe0f2", "#e2d6ef", "#f3e3b5", "#f5c6d8", "#2e2a26"];

/** No background, or one of a few soft fills. */
function FillPicker({ value, onPick, label = "Background" }: { value: string | null | undefined; onPick: (c: string | null) => void; label?: string }) {
  return (
    <div className="pb-popover__row pb-fill" role="radiogroup" aria-label={label}>
      <button role="radio" aria-checked={!value} className="pb-swatch pb-swatch--none" aria-label="No background" onClick={() => onPick(null)} />
      {FILLS.map((c) => (
        <button key={c} role="radio" aria-checked={c === value} className="pb-swatch pb-swatch--paper" aria-label={`Background ${c}`}
          style={{ ["--sw" as string]: c }} onClick={() => onPick(c)} />
      ))}
    </div>
  );
}

const SHAPES: { v: ShapeKind; label: string; d: ReactNode }[] = [
  { v: "rect", label: "Rectangle", d: <rect x="3" y="5" width="16" height="12" rx="1" /> },
  { v: "round", label: "Rounded", d: <rect x="3" y="5" width="16" height="12" rx="4" /> },
  { v: "ellipse", label: "Ellipse", d: <ellipse cx="11" cy="11" rx="8" ry="6" /> },
  { v: "triangle", label: "Triangle", d: <path d="M11 4 19 18H3z" /> },
  { v: "diamond", label: "Diamond", d: <path d="M11 3l8 8-8 8-8-8z" /> },
  { v: "hexagon", label: "Hexagon", d: <path d="M7 4h8l4 7-4 7H7l-4-7z" /> },
  { v: "star", label: "Star", d: <path d="M11 3l2.4 5 5.4.6-4 3.7 1.1 5.4L11 15l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" /> },
  { v: "bubble", label: "Speech bubble", d: <path d="M5 4h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3v-3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /> },
  { v: "line", label: "Line", d: <path d="M4 18 18 4" /> },
];

function ShapeGrid({ value, onPick }: { value: ShapeKind; onPick: (v: ShapeKind) => void }) {
  return (
    <div className="pb-shapes" role="radiogroup" aria-label="Shape">
      {SHAPES.map((s) => (
        <button key={s.v} role="radio" aria-checked={s.v === value} aria-label={s.label} title={s.label} onClick={() => onPick(s.v)}>
          <svg viewBox="0 0 22 22" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{s.d}</svg>
        </button>
      ))}
    </div>
  );
}

function ShapeStyle({ stroke, fill, width, dash, onChange }:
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

function AngleControl({ id }: { id: string }) {
  const it = useBoardStore((s) => s.items[id]);
  if (!it) return null;
  const set = (rot: number) => apply([{ t: "put", item: { ...boardStore.getState().items[id], rot } }], { mergeKey: `rot:${id}` });
  return (
    <div className="pb-popover__row pb-thick">
      <span className="pb-thick__aa" aria-hidden="true" style={{ fontSize: 13 }}>{Math.round(it.rot || 0)}°</span>
      <input type="range" aria-label="Angle" min={-180} max={180} step={1} value={Math.round(it.rot || 0)}
        onChange={(e) => set(Number(e.target.value))} onPointerUp={() => sealHistory()} />
      <button className="pb-mini" onClick={() => { set(0); sealHistory(); }}>Straighten</button>
    </div>
  );
}

const LABEL_POS =[{ v: "below" as const, label: "Below" }, { v: "above" as const, label: "Above" }, { v: "tag" as const, label: "Tag" }];

function LabelField({ item }: { item: LinkItem | ImageItem }) {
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
      <input className="pb-labelfield" value={v} placeholder={item.kind === "link" ? "Name this link" : "Caption this image"}
        onChange={(e) => setV(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      {live?.label && (
        <>
          {item.kind === "image" && <Segmented label="Label position" value={style.pos ?? "below"} options={LABEL_POS} onPick={(p) => setStyle({ pos: p })} />}
          <FontPicker value={style.font ?? "hand"} onPick={(f) => setStyle({ font: f })} />
          <TextSize value={style.size ?? (style.font && style.font !== "hand" ? 14 : 20)} onChange={(s) => setStyle({ size: s })} />
          <span className="pb-sub">Colour</span>
          <ColorPicker palette={INK_PALETTE} value={style.color ?? "auto"} onPick={(c) => setStyle({ color: c })} />
          <span className="pb-sub">Background</span>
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
            {dot(t.tool) && <i className="pb-tool__dot" style={{ background: paint(dot(t.tool)) }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
