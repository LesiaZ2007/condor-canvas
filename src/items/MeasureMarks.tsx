"use client";
import { useLayoutEffect, useState, type RefObject } from "react";
import type { Measure, Vec } from "@/model/types";
import { angleDeg, formatAngle, formatLength, lengthPx, type Scale } from "./measure";

type Props = { measures: Measure[]; scale?: Scale; natW: number; natH: number; picked?: string | null; onPick?: (id: string) => void };

const mid = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
/** A spot just inside an angle, along the line that halves it, so its label sits in the angle. */
function inside(a: Vec, v: Vec, b: Vec): Vec {
  const ua = { x: a.x - v.x, y: a.y - v.y }, ub = { x: b.x - v.x, y: b.y - v.y };
  const la = Math.hypot(ua.x, ua.y) || 1, lb = Math.hypot(ub.x, ub.y) || 1;
  const bx = ua.x / la + ub.x / lb, by = ua.y / la + ub.y / lb;
  const lbis = Math.hypot(bx, by);
  const r = Math.min(0.09, la * 0.6, lb * 0.6);
  return lbis < 1e-3 ? { x: v.x, y: v.y - r } : { x: v.x + (bx / lbis) * r, y: v.y + (by / lbis) * r };
}
const pct = (p: Vec) => ({ left: `${p.x * 100}%`, top: `${p.y * 100}%` });

/** Ruler lines and angles over a photo; fills its positioned parent exactly. */
export function MeasureMarks({ measures, scale, natW, natH, picked, onPick }: Props) {
  return (
    <div className="cc-measures" aria-hidden={!onPick}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {measures.map((m) => {
          const cls = `cc-measures__line${m.id === picked ? " is-picked" : ""}`;
          return m.kind === "line" ? (
            <g key={m.id} className={cls}>
              <line x1={m.a.x * 100} y1={m.a.y * 100} x2={m.b.x * 100} y2={m.b.y * 100} />
            </g>
          ) : (
            <g key={m.id} className={cls}>
              <polyline points={`${m.a.x * 100},${m.a.y * 100} ${m.v.x * 100},${m.v.y * 100} ${m.b.x * 100},${m.b.y * 100}`} />
            </g>
          );
        })}
      </svg>
      {measures.flatMap((m) => (m.kind === "line" ? [m.a, m.b] : [m.a, m.v, m.b]).map((p, i) => (
        <span key={`${m.id}-${i}`} className="cc-measures__dot" style={pct(p)} />
      )))}
      {measures.map((m) => {
        const text = m.kind === "line" ? formatLength(lengthPx(m.a, m.b, natW, natH), scale) : formatAngle(angleDeg(m.a, m.v, m.b, natW, natH));
        const at = m.kind === "line" ? mid(m.a, m.b) : inside(m.a, m.v, m.b);
        const Tag = onPick ? "button" : "span";
        return (
          <Tag key={m.id} className={`cc-measures__tag${m.kind === "angle" ? " cc-measures__tag--angle" : ""}${m.id === picked ? " is-picked" : ""}`}
            style={pct(at)} onClick={onPick ? () => onPick(m.id) : undefined}
            onPointerDown={onPick ? (e: React.PointerEvent) => e.stopPropagation() : undefined}>{text}</Tag>
        );
      })}
    </div>
  );
}

/** Keeps the marks over the <img> itself, whatever border the card has. */
export function useImgBox(img: RefObject<HTMLImageElement | null>, on: boolean) {
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const el = img.current;
    if (!on || !el) { setBox(null); return; }
    const read = () => setBox({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [img, on]);
  return box;
}
