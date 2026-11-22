import { MAX_EDGE } from "./images";

/** Pages beyond this are left out (each page is a picture on the board). */
export const PDF_MAX_PAGES = 60;
/** How wide each page is placed on the board. */
export const PDF_PAGE_W = 600;

/** Render scale for a page of w × h points: as sharp as the picture size limit allows, at most 4×. */
export function pdfPageSize(w: number, h: number): { scale: number; w: number; h: number } {
  const scale = Math.min(4, MAX_EDGE / Math.max(w, h));
  return { scale, w: Math.round(w * scale), h: Math.round(h * scale) };
}

/** Turns each page of a PDF into a PNG, in order. pdf.js is loaded only when a PDF arrives. */
export async function renderPdf(file: Blob, onPage?: (done: number, of: number) => void): Promise<{ pages: Blob[]; total: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const n = Math.min(doc.numPages, PDF_MAX_PAGES);
    const pages: Blob[] = [];
    for (let i = 1; i <= n; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const size = pdfPageSize(base.width, base.height);
      const canvas = Object.assign(document.createElement("canvas"), { width: size.w, height: size.h });
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size.w, size.h);
      await page.render({ canvas, canvasContext: ctx, viewport: page.getViewport({ scale: size.scale }) }).promise;
      pages.push(await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("render"))), "image/png")));
      page.cleanup();
      canvas.width = canvas.height = 0;
      onPage?.(i, n);
    }
    return { pages, total: doc.numPages };
  } finally {
    void task.destroy();
  }
}
