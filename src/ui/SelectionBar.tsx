"use client";
import { requestFit } from "@/canvas/view";
import { openCrop } from "./CropDialog";
import { openMeasure } from "./MeasureDialog";
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import type { FrameItem, ImageItem, InkChunk, LinkItem, ShapeItem, TextItem } from "@/model/types";
import { apply, boardStore, useBoardStore, sealHistory } from "@/store/boardStore";
import { useToolStore } from "@/canvas/tools";
import { openPanel, selKey, selStore, selectionBounds } from "@/select/selectTool";
import { restyleMergeKey, restyleSelection, type StylePatch } from "@/select/restyle";
import { reorderLayers, type LayerMove } from "@/select/layers";
import { deleteSelection } from "@/select/selection";
import { rotatable } from "@/select/rotate";
import { editStore, formatWhileEditing } from "@/items/textEditing";
import type { Selection } from "@/select/selection";
import { ColorPicker } from "./ColorPicker";
import { FontPicker } from "./FontPicker";
import { HL_PALETTE, INK_PALETTE } from "./colors";
import {
  AngleControl, FillPicker, LabelField, STICKY_COLORS, Segmented, ShapeStyle, StickySwatches, TextSize, Thickness,
} from "./Toolbar";

type Mark = "bold" | "italic" | "underline" | "strike";
type SectionDef = { key: string; label: string; body: ReactNode };

const EXEC: Record<Mark, string> = { bold: "bold", italic: "italic", underline: "underline", strike: "strikeThrough" };
const BLOCKS: { v: "h" | "p" | "li"; label: string; node: ReactNode }[] = [
  { v: "h", label: "Heading", node: "H" }, { v: "p", label: "Normal text", node: "¶" }, { v: "li", label: "Bulleted list", node: "•" },
];

/** One row of text formatting. While typing it acts on the highlighted text (or the whole note if nothing is highlighted). */
function TextMarks({ text, restyle, editing }: { text: TextItem; restyle: (p: StylePatch) => void; editing: boolean }) {
  const all = (k: Mark) => text.doc.length > 0 && text.doc.every((b) => b.spans.every((s) => s[k]));
  const marks: { k: Mark; node: ReactNode }[] = [
    { k: "bold", node: <b>B</b> }, { k: "italic", node: <i>I</i> }, { k: "underline", node: <u>U</u> }, { k: "strike", node: <s>S</s> },
  ];
  return (
    <div className="pb-marks">
      {marks.map(({ k, node }) => (
        <button key={k} className="pb-markbtn" aria-label={k} aria-pressed={all(k)}
          onClick={() => (editing ? formatWhileEditing(EXEC[k]) : restyle({ textMark: { [k]: !all(k) } }))}>{node}</button>
      ))}
      <span className="pb-format__sep" />
      {BLOCKS.map((b) => (
        <button key={b.v} className="pb-markbtn" aria-label={b.label} title={b.label}
          onClick={() => (editing ? formatWhileEditing(b.v === "li" ? "insertUnorderedList" : "formatBlock", b.v === "h" ? "h3" : b.v === "p" ? "p" : undefined) : restyle({ textBlock: b.v }))}>{b.node}</button>
      ))}
      <span className="pb-format__sep" />
      {(["left", "center", "right"] as const).map((a) => (
        <button key={a} className="pb-markbtn" aria-label={`Align ${a}`} aria-pressed={(text.align ?? "left") === a} onClick={() => restyle({ textAlign: a })}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d={a === "left" ? "M2 4h12M2 8h8M2 12h10" : a === "center" ? "M2 4h12M4 8h8M3 12h10" : "M2 4h12M6 8h8M4 12h10"} />
          </svg>
        </button>
      ))}
    </div>
  );
}

function ImageBorder({ img, restyle }: { img: ImageItem; restyle: (p: StylePatch) => void }) {
  return (
    <>
      <Segmented label="Border" value={img.frame ?? "print"} onPick={(v) => restyle({ imageFrame: v })}
        options={[{ v: "print", label: "Printed" }, { v: "polaroid", label: "Polaroid" }, { v: "line", label: "Line" }, { v: "none", label: "None" }]} />
      <div className="pb-popover__row pb-thick">
        <span className="pb-thick__aa" aria-hidden="true" style={{ fontSize: 12 }}>Corners</span>
        <input type="range" aria-label="Corner rounding" min={0} max={40} step={1} value={img.radius ?? 0}
          onChange={(e) => restyle({ imageRadius: Number(e.target.value) })} />
      </div>
      {(img.frame ?? "print") !== "none" && (
        <>
          <span className="pb-sub">Border colour</span>
          <ColorPicker palette={["#ffffff", "#f5f2ed", ...INK_PALETTE.slice(1).filter((c) => c !== "#ffffff")]} value={img.frameColor ?? "#ffffff"} onPick={(c) => restyle({ imageFrameColor: c })} />
        </>
      )}
    </>
  );
}

const AREA_COLORS = ["auto", "#24407a", "#3d7a5c", "#a8323e", "#5a4a8a", "#c79a2a", "#8a847c"];

/** Rename and colour a named area. */
function AreaField({ area }: { area: FrameItem }) {
  const [name, setName] = useState(area.name);
  const put = (patch: Partial<FrameItem>) => {
    const cur = boardStore.getState().items[area.id];
    if (cur?.kind === "frame") apply([{ t: "put", item: { ...cur, ...patch } }]);
  };
  return (
    <>
      <input className="pb-labelfield" aria-label="Area name" value={name} autoFocus onChange={(e) => setName(e.target.value)}
        onBlur={() => { if (name.trim() && name.trim() !== area.name) put({ name: name.trim() }); }}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      <div className="pb-popover__row">
        {AREA_COLORS.map((c) => (
          <button key={c} className="pb-swatch" aria-label={c === "auto" ? "Theme colour" : `Colour ${c}`} aria-pressed={(area.color ?? "auto") === c}
            style={{ ["--sw" as string]: c === "auto" ? "var(--pb-muted)" : c }} onClick={() => put({ color: c })} />
        ))}
      </div>
    </>
  );
}

function sectionsFor(sel: Selection, editing: boolean): SectionDef[] {
  const items = boardStore.getState().items;
  const picked = sel.itemIds.map((id) => items[id]).filter(Boolean);
  const strokes = sel.strokeRefs.flatMap((r) => (items[r.chunkId] as InkChunk | undefined)?.strokes.filter((s) => s.id === r.strokeId) ?? []);
  const restyle = (p: StylePatch) => apply(restyleSelection(sel, boardStore.getState().items, p), { mergeKey: restyleMergeKey(sel, p) });
  const layer = (m: LayerMove) => apply(reorderLayers(selStore.getState().sel.itemIds, boardStore.getState().items, m));
  const stroke = strokes[0];
  const text = picked.find((i): i is TextItem => i.kind === "text");
  const sticky = picked.find((i) => i.kind === "sticky");
  const shape = picked.find((i): i is ShapeItem => i.kind === "shape");
  const image = picked.length === 1 && picked[0].kind === "image" ? (picked[0] as ImageItem) : null;
  const labelled = picked.length === 1 && (picked[0].kind === "link" || picked[0].kind === "image") ? (picked[0] as LinkItem | ImageItem) : null;
  const out: SectionDef[] = [];
  const area = picked.length === 1 && picked[0].kind === "frame" ? picked[0] : null;
  if (area?.kind === "frame") out.push({ key: "area", label: "Area", body: <AreaField key={area.id} area={area} /> });
  if (stroke) out.push({ key: "ink", label: "Ink", body: (
    <>
      <ColorPicker palette={stroke.highlighter ? HL_PALETTE : INK_PALETTE} value={stroke.color} onPick={(c) => restyle({ inkColor: c })} />
      <Thickness value={stroke.size} min={stroke.highlighter ? 6 : 1} max={stroke.highlighter ? 40 : 16} step={0.5}
        color={stroke.color} opacity={stroke.highlighter ? stroke.opacity ?? 0.45 : 1} onChange={(v) => restyle({ inkSize: v })} />
    </>
  ) });
  if (text) out.push({ key: "text", label: "Text", body: (
    <>
      <TextMarks text={text} restyle={restyle} editing={editing} />
      <FontPicker value={text.font ?? "sans"} onPick={(v) => restyle({ textFont: v })} />
      <TextSize value={text.size ?? 15} onChange={(v) => restyle({ textSize: v })} />
      <span className="pb-sub">Colour</span>
      <ColorPicker palette={INK_PALETTE} value={text.color ?? "auto"} onPick={(c) => restyle({ textColor: c })} />
      <span className="pb-sub">Background</span>
      <FillPicker value={text.bg} onPick={(c) => restyle({ textBg: c })} />
    </>
  ) });
  if (sticky?.kind === "sticky") out.push({ key: "sticky", label: "Note", body: (
    <>
      <StickySwatches value={sticky.color ?? STICKY_COLORS[0]} onPick={(c) => restyle({ stickyColor: c })} />
      <Segmented label="Lettering" value={sticky.font ?? "hand"} onPick={(v) => restyle({ stickyFont: v })}
        options={[{ v: "hand", label: "Handwritten" }, { v: "type", label: "Typed" }]} />
    </>
  ) });
  if (shape) out.push({ key: "shape", label: "Shape", body: (
    <ShapeStyle stroke={shape.stroke} fill={shape.fill} width={shape.strokeWidth ?? 2} dash={!!shape.dash} onChange={restyle} />
  ) });
  if (image) out.push({ key: "border", label: "Border", body: <ImageBorder img={image} restyle={restyle} /> });
  if (labelled) out.push({ key: "label", label: "Label", body: <LabelField key={labelled.id} item={labelled} /> });
  if (picked.length === 1 && rotatable(picked[0])) out.push({ key: "angle", label: "Angle", body: <AngleControl id={picked[0].id} /> });
  if (picked.length) out.push({ key: "layer", label: "Layer", body: (
    <div className="pb-layers pb-layers--flat" role="group" aria-label="Layer">
      <button onClick={() => layer("back")}>To back</button>
      <button onClick={() => layer("backward")}>Backward</button>
      <button onClick={() => layer("forward")}>Forward</button>
      <button onClick={() => layer("front")}>To front</button>
    </div>
  ) });
  return out;
}

/** Floats above (or below, if there's no room) whatever is selected, at a constant size. */
export function SelectionBar({ zoom, cameraX, cameraY, viewW, viewH }:
  { zoom: number; cameraX: number; cameraY: number; viewW: number; viewH: number }) {
  const sel = useStore(selStore, (s) => s.sel);
  const lasso = useStore(selStore, (s) => s.lasso);
  const items = useBoardStore((s) => s.items);
  const tool = useToolStore((s) => s.tool);
  const editing = useStore(editStore, (s) => s.editingId);
  const panel = useStore(selStore, (s) => s.panel);
  const panelFor = useStore(selStore, (s) => s.panelFor);
  // a slider or colour drag is one undo step: close it when the pointer lifts
  useEffect(() => { const up = () => sealHistory(); window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up); }, []);
  // a panel only belongs to the selection it was opened for
  // While typing in a text note the bar shows that note's text menu (same menu as when it is selected).
  const editingText = !!editing && items[editing]?.kind === "text";
  const target: Selection = editingText ? { itemIds: [editing!], strokeRefs: [] } : sel;
  const open = editingText ? (panelFor === selKey(target) ? panel : "text") : panelFor === selKey(sel) ? panel : null;
  const setOpen = (p: string | null) => openPanel(p, target);
  if (editingText ? false : tool !== "select" || editing || lasso) return null;
  const b = selectionBounds(target, items);
  if (!b) return null;
  const sections = sectionsFor(target, editingText).filter((x) => !editingText || x.key === "text");
  if (!sections.length) return null;
  const topOnScreen = (b.y - cameraY) * zoom;
  const bottomOnScreen = (b.y + b.h - cameraY) * zoom;
  const spaceAbove = topOnScreen, spaceBelow = viewH - bottomOnScreen;
  const above = spaceAbove >= spaceBelow;
  const room = Math.max(spaceAbove, spaceBelow);
  const inside = room < 70; // no room either side: sit just inside the top of the selection
  const inv = 1 / zoom;
  const gapPx = above ? 52 : 18; // above: clear the rotate handle
  const gap = gapPx * inv;
  // Space left for the open panel once the chip row and gaps are taken: never taller than the screen allows.
  const insideTop = Math.max(0, topOnScreen) + gapPx;
  const panelMax = Math.max(120, (inside ? viewH - insideTop : room - gapPx) - 44 - 20);
  // Keep the bar and its panel fully on screen horizontally (panel is 304px wide).
  const MARGIN = 12, BAR_W = Math.min(316, viewW - MARGIN * 2);
  const leftOnScreen = Math.min(Math.max((b.x - cameraX) * zoom, MARGIN), Math.max(MARGIN, viewW - BAR_W - MARGIN));
  const left = cameraX + leftOnScreen * inv;
  const insideY = cameraY + insideTop * inv;
  const current = sections.find((s) => s.key === open);
  const one = !editingText && sel.itemIds.length === 1 && sel.strokeRefs.length === 0 ? items[sel.itemIds[0]] : undefined;
  const photo = one?.kind === "image" ? one : null;
  return (
    <div className={`pb-selbar ${above && !inside ? "pb-selbar--above" : "pb-selbar--below"}`} data-no-canvas
      onPointerDown={(e) => { e.stopPropagation(); if ((e.target as Element).closest("button")) e.preventDefault(); /* buttons keep the note focused */ }}
      style={{
        left, top: inside ? insideY : above ? b.y - gap : b.y + b.h + gap,
        transform: above && !inside ? `scale(${inv}) translateY(-100%)` : `scale(${inv})`,
        ["--pb-panel-max" as string]: `${panelMax}px`,
      }}>
      <div className="pb-selbar__chips" role="toolbar" aria-label="Selection options">
        {sections.map((s) => (
          <button key={s.key} aria-expanded={open === s.key} onClick={() => setOpen(open === s.key ? null : s.key)}>{s.label}</button>
        ))}
        {photo && <button onClick={() => openCrop(photo.id)}>Crop detail</button>}
        {photo && <button onClick={() => openMeasure(photo.id)}>Measure</button>}
        {photo?.sourceId && items[photo.sourceId] && (
          <button onClick={() => { const p = items[photo.sourceId!]; const pad = 60; requestFit({ x: p.x - pad, y: p.y - pad, w: p.w + pad * 2, h: p.h + pad * 2 }); selStore.setState({ sel: { itemIds: [p.id], strokeRefs: [] }, panel: null }); }}>Full photo</button>
        )}
        <button className="pb-selbar__danger" aria-label="Delete selection"
          onClick={() => { apply(deleteSelection(selStore.getState().sel, boardStore.getState().items)); selStore.setState({ sel: { itemIds: [], strokeRefs: [] }, panel: null }); }}>Delete</button>
      </div>
      {current && <div className="pb-popover pb-selbar__panel" role="dialog" aria-label={current.label}>{current.body}</div>}
    </div>
  );
}
