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
  const [lines, setLines] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const node = pad.current!;
    const log = (s: string) => setLines((l) => [...l.slice(-80), s]);
    const presses = new Map<number, Press & { x: number; y: number; t: number }>();
    let hover = "";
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
      try { node.setPointerCapture(e.pointerId); } catch { /* gone */ }
      presses.set(e.pointerId, { type: e.pointerType, button: e.button, downButtons: e.buttons, allButtons: e.buttons, moves: 0, dist: 0, pressure: e.pressure, ended: "", ms: 0, x: e.clientX, y: e.clientY, t: e.timeStamp });
    };
    const move = (e: PointerEvent) => {
      const p = presses.get(e.pointerId);
      if (!p) {
        const h = `${e.pointerType} buttons=${e.buttons}`;
        if (h !== hover) { hover = h; log(`hover: ${h}`); }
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
    const menu = (e: MouseEvent) => { e.preventDefault(); log(`contextmenu button=${e.button} buttons=${e.buttons} src=${(e as PointerEvent).pointerType ?? "?"}`); };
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
    return () => {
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
        <span style={{ flex: 1, minWidth: 200 }}>In the box: draw a line with the pen, then hold the side button and draw, then tap twice with the button held, then draw with a finger.</span>
        <button onClick={() => void copy()} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #2e2a26", background: "#2e2a26", color: "#f5f2ed", font: "inherit" }}>{copied ? "Copied" : "Copy report"}</button>
        <button onClick={() => setLines((l) => l.slice(0, 5))} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #2e2a26", background: "transparent", color: "inherit", font: "inherit" }}>Clear</button>
      </div>
      <div ref={pad} style={{ flex: 1, margin: "0 16px", borderRadius: 12, border: "2px dashed #b9b0a5", background: "#fff", touchAction: "none", cursor: "crosshair" }} />
      <pre style={{ height: "34vh", overflow: "auto", margin: 16, padding: 10, background: "#ebe6df", borderRadius: 8, font: "12px ui-monospace, monospace", whiteSpace: "pre-wrap", cursor: "default" }}>{lines.join("\n")}</pre>
    </main>
  );
}
