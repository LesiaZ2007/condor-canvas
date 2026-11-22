"use client";
import type { Rect } from "@/model/types";
import { setRenderAll } from "@/canvas/view";
import { exportScale, pdfPage } from "@/items/exportPlan";

export type ExportFormat = "png" | "pdf" | "print";

const frames = (n: number) => new Promise<void>((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const GREY = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"><rect width="4" height="3" fill="#d9d2c7"/></svg>');
const SKIP = ["cc-backing", "cc-sel", "cc-selbar", "cc-lasso", "cc-live", "cc-undo", "cc-toolbar", "cc-format"];

/** Draws a box of the board into a PNG data URL. */
export async function captureRect(rect: Rect, sharpness: number): Promise<string> {
  const { toPng } = await import("html-to-image");
  setRenderAll(true);
  try {
    await frames(3);
    const world = document.querySelector<HTMLElement>(".cc-world");
    const table = document.querySelector<HTMLElement>(".cc-table");
    if (!world || !table) throw new Error("Nothing to export.");
    const bg = getComputedStyle(table).backgroundColor;
    return await toPng(world, {
      width: Math.ceil(rect.w),
      height: Math.ceil(rect.h),
      pixelRatio: exportScale(rect, sharpness),
      backgroundColor: bg,
      cacheBust: false,
      imagePlaceholder: GREY,
      style: { transform: `translate(${-rect.x}px, ${-rect.y}px)`, transformOrigin: "0 0", width: `${rect.w}px`, height: `${rect.h}px` },
      filter: (n) => {
        if (!(n instanceof HTMLElement)) return true;
        if (n.tagName === "IFRAME") return false;
        return !SKIP.some((c) => n.classList.contains(c));
      },
    });
  } finally {
    setRenderAll(false);
  }
}

function download(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

const safe = (s: string) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "condor-canvas";

/** Exports a box of the board as a PNG, a PDF, or straight to the printer. */
export async function exportRect(rect: Rect, format: ExportFormat, sharpness: number, name: string): Promise<void> {
  const png = await captureRect(rect, sharpness);
  if (format === "png") return download(png, `${safe(name)}.png`);
  if (format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const p = pdfPage(rect);
    const doc = new jsPDF({ orientation: p.orientation, unit: "mm", format: [p.w, p.h] });
    doc.addImage(png, "PNG", 0, 0, p.w, p.h);
    doc.save(`${safe(name)}.pdf`);
    return;
  }
  // print: a hidden frame holding just the picture, fitted to the page
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const d = frame.contentDocument!;
  d.open();
  d.write(`<!doctype html><title>${safe(name)}</title><style>@page{margin:10mm}html,body{margin:0}img{width:100%;height:auto;display:block}</style><img src="${png}">`);
  d.close();
  const img = d.querySelector("img")!;
  await new Promise<void>((res) => (img.complete ? res() : (img.onload = () => res())));
  frame.contentWindow!.focus();
  frame.contentWindow!.print();
  setTimeout(() => frame.remove(), 60_000);
}
