"use client";
import { useEffect, useState, type ReactNode } from "react";
import { setTool, toolStore, useToolStore, type Tool } from "@/canvas/tools";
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
export const HL_COLORS = ["#f4b49c", "#bfe0c7", "#b9d3ef"];
const PEN_SIZES = [2.5, 4, 7];
const HL_SIZES = [12, 18, 28];

export function Toolbar({ onImage }: { onImage?: () => void }) {
  const tool = useToolStore((s) => s.tool);
  const st = useToolStore((s) => s);
  const [popover, setPopover] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable='true']")) return;
      const t = TOOLS.find((x) => x.key === e.key.toLowerCase());
      if (t) { pick(t.tool); }
      if (e.key === "Escape") setPopover(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function pick(t: Tool) {
    if (t === "image") { onImage?.(); return; }
    if (t === tool && (t === "pen" || t === "highlighter")) { setPopover((p) => !p); return; }
    setPopover(false);
    setTool(t);
  }

  const isHl = tool === "highlighter";
  const colors = isHl ? HL_COLORS : PEN_COLORS;
  const sizes = isHl ? HL_SIZES : PEN_SIZES;
  const curColor = isHl ? st.hlColor : st.penColor;
  const curSize = isHl ? st.hlSize : st.penSize;

  return (
    <div className="pb-toolbar" data-no-canvas>
      {popover && (tool === "pen" || isHl) && (
        <div className="pb-popover" role="dialog" aria-label={isHl ? "Highlighter options" : "Pen options"}>
          <div className="pb-popover__row">
            {colors.map((c) => (
              <button key={c} className="pb-swatch" aria-label={`Colour ${c}`} aria-pressed={c === curColor}
                style={{ ["--sw" as string]: c }}
                onClick={() => toolStore.setState(isHl ? { hlColor: c } : { penColor: c })} />
            ))}
          </div>
          <div className="pb-popover__row">
            {sizes.map((s) => (
              <button key={s} className="pb-size" aria-label={`Size ${s}`} aria-pressed={s === curSize}
                onClick={() => toolStore.setState(isHl ? { hlSize: s } : { penSize: s })}>
                <span style={{ width: Math.min(4 + s * 1.6, 22), height: Math.min(4 + s * 1.6, 22), background: curColor, opacity: isHl ? 0.6 : 1 }} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="pb-toolbar__pill" role="toolbar" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t.tool} className="pb-tool" aria-label={t.label} title={`${t.label} (${t.key.toUpperCase()})`}
            aria-pressed={tool === t.tool} onClick={() => pick(t.tool)}>
            {t.icon}
            {(t.tool === "pen" || t.tool === "highlighter") && (
              <i className="pb-tool__dot" style={{ background: t.tool === "pen" ? st.penColor : st.hlColor }} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
