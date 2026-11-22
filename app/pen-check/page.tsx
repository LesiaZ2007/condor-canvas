"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Records exactly what this device's browser sends for a pen: pointer type, buttons, and the
 * extra events (context menu, touch) some browsers send instead. Nothing leaves the device;
 * "Copy report" puts the text on the clipboard to paste into a message.
 */
type Press = { type: string; button: number; downButtons: number; allButtons: number; moves: number; dist: number; pressure: number; ended: string; ms: number };

export default function PenCheck() {
  const pad = useRef<HTMLDivElement>(null);
  const ink_ = useRef<HTMLCanvasElement>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const node = pad.current!;
    const log = (s: string) => setLines((l) => [...l.slice(-80), s]);
    const presses = new Map<number, Press & { x: number; y: number; t: number }>();
    let hover = "";
    /** pen movement with a button flag but no press: what the side button sends on some tablets */
    let ghost: { x: number; y: number; n: number; dist: number; pMin: number; pMax: number; t: number; end: number } | null = null;
    const flushGhost = () => {
      const g = ghost!; ghost = null;
      log(`  ...moves=${g.n} moved=${Math.round(g.dist)}px pressure=${g.pMin.toFixed(2)}-${g.pMax.toFixed(2)} ${Math.round(g.end - g.t)}ms`);
    };
    const other = (e: Event) => { if (ghost) flushGhost(); const p = e as PointerEvent; log(`${e.type} ${p.pointerType ?? ""} buttons=${p.buttons ?? ""}`); };
    const others = ["pointerover", "pointerout", "lostpointercapture"];
    const head = [
      `app ${process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev"}`,
      navigator.userAgent,
      `coarse=${matchMedia("(pointer: coarse)").matches} anyFine=${matchMedia("(any-pointer: fine)").matches} hover=${matchMedia("(any-hover: hover)").matches} touchPoints=${navigator.maxTouchPoints}`,
      `penSeen=${localStorage.getItem("cc-pen-seen")} fingerDraw=${localStorage.getItem("cc-finger-draw")}`,
      `standalone=${matchMedia("(display-mode: standalone)").matches}`,
    ];
    setLines(head);
    const down = (e: PointerEvent) => {
      e.preventDefault();
      if (ghost) flushGhost();
      try { node.setPointerCapture(e.pointerId); } catch { /* gone */ }
      presses.set(e.pointerId, { type: e.pointerType, button: e.button, downButtons: e.buttons, allButtons: e.buttons, moves: 0, dist: 0, pressure: e.pressure, ended: "", ms: 0, x: e.clientX, y: e.clientY, t: e.timeStamp });
    };
    const ink = ink_.current!;
    const ctx = ink.getContext("2d")!;
    const fit = () => { const r = node.getBoundingClientRect(); ink.width = r.width; ink.height = r.height; };
    fit();
    const dot = (e: PointerEvent, color: string) => {
      const r = node.getBoundingClientRect();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(e.clientX - r.left, e.clientY - r.top, 2.5, 0, Math.PI * 2); ctx.fill();
    };
    const move = (e: PointerEvent) => {
      const p = presses.get(e.pointerId);
      if (p) dot(e, "#2e2a26");
      else if (e.buttons) dot(e, "#c0392b");
      if (!p) {
        const h = `${e.pointerType} buttons=${e.buttons}`;
        if (h !== hover) {
          if (ghost) flushGhost();
          hover = h; log(`hover: ${h} button=${e.button}`);
          if (e.buttons) ghost = { x: e.clientX, y: e.clientY, n: 0, dist: 0, pMin: e.pressure, pMax: e.pressure, t: e.timeStamp, end: e.timeStamp };
        }
        if (ghost && e.buttons) {
          ghost.n++; ghost.dist = Math.max(ghost.dist, Math.hypot(e.clientX - ghost.x, e.clientY - ghost.y));
          ghost.pMin = Math.min(ghost.pMin, e.pressure); ghost.pMax = Math.max(ghost.pMax, e.pressure); ghost.end = e.timeStamp;
        }
        return;
      }
      p.moves++; p.allButtons |= e.buttons; p.dist = Math.max(p.dist, Math.hypot(e.clientX - p.x, e.clientY - p.y));
      p.pressure = Math.max(p.pressure, e.pressure);
    };
    const end = (e: PointerEvent) => {
      const p = presses.get(e.pointerId);
      if (!p) { log(`${e.type} without a down: ${e.pointerType} button=${e.button}`); return; }
      presses.delete(e.pointerId);
      log(`PRESS ${p.type} button=${p.button} buttons@down=${p.downButtons} buttons-any=${p.allButtons} moved=${Math.round(p.dist)}px moves=${p.moves} pressure=${p.pressure.toFixed(2)} ${Math.round(e.timeStamp - p.t)}ms ended=${e.type}`);
    };
    const menu = (e: MouseEvent) => { e.preventDefault(); if (ghost) flushGhost(); log(`contextmenu button=${e.button} buttons=${e.buttons} src=${(e as PointerEvent).pointerType ?? "?"}`); };
    const aux = (e: MouseEvent) => log(`auxclick button=${e.button}`);
    const touch = (e: TouchEvent) => {
      const t = e.changedTouches[0] as Touch & { touchType?: string };
      log(`${e.type} touchType=${t?.touchType ?? "?"} force=${t?.force?.toFixed(2)}`);
    };
    const opts = { passive: false } as const;
    node.addEventListener("pointerdown", down, opts);
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
    node.addEventListener("contextmenu", menu);
    node.addEventListener("auxclick", aux);
    node.addEventListener("touchstart", touch, opts);
    node.addEventListener("touchend", touch);
    for (const t of others) node.addEventListener(t, other);
    return () => {
      for (const t of others) node.removeEventListener(t, other);
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", end);
      node.removeEventListener("pointercancel", end);
      node.removeEventListener("contextmenu", menu);
      node.removeEventListener("auxclick", aux);
      node.removeEventListener("touchstart", touch);
      node.removeEventListener("touchend", touch);
    };
  }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(lines.join("\n")); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  return (
    <main style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: "#f5f2ed", color: "#2e2a26", font: "14px system-ui, sans-serif", userSelect: "none", WebkitUserSelect: "none" }}>
      <div style={{ padding: "12px 16px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <strong>Pen check</strong>
        <span style={{ flex: 1, minWidth: 200 }}>In the box: draw a line with the pen, then hold the side button and draw, then tap twice with the button held, then draw with a finger. Dark dots: a normal press. Red dots: movement with a button flag but no press.</span>
        <button onClick={() => void copy()} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #2e2a26", background: "#2e2a26", color: "#f5f2ed", font: "inherit" }}>{copied ? "Copied" : "Copy report"}</button>
        <button onClick={() => { setLines((l) => l.slice(0, 5)); const c = ink_.current; c?.getContext("2d")?.clearRect(0, 0, c.width, c.height); }} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #2e2a26", background: "transparent", color: "inherit", font: "inherit" }}>Clear</button>
      </div>
      <div ref={pad} style={{ flex: 1, margin: "0 16px", borderRadius: 12, border: "2px dashed #b9b0a5", background: "#fff", touchAction: "none", cursor: "crosshair", position: "relative", overflow: "hidden" }}>
        <canvas ref={ink_} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
      </div>
      <pre style={{ height: "34vh", overflow: "auto", margin: 16, padding: 10, background: "#ebe6df", borderRadius: 8, font: "12px ui-monospace, monospace", whiteSpace: "pre-wrap", cursor: "default" }}>{lines.join("\n")}</pre>
    </main>
  );
}
