import { beforeEach, describe, expect, it } from "vitest";
import { addImages, type ImageDeps } from "@/items/images";
import { classifyClipboard } from "@/input/paste";
import { pdfPageSize } from "@/items/pdf";
import { boardStore, createBoard, resetStore } from "@/store/boardStore";
import type { ImageItem } from "@/model/types";

let tab: string;
beforeEach(() => { resetStore(); tab = createBoard("B").tabOrder[0]; });

const pdf = new Blob(["%PDF-1.7"], { type: "application/pdf" });
const png = new Blob(["p"], { type: "image/png" });

describe("PDFs", () => {
  it("a PDF file is recognised next to pictures", () => {
    expect(classifyClipboard({ files: [pdf], text: "", html: "" })).toEqual([{ kind: "pdf", files: [pdf] }]);
    expect(classifyClipboard({ files: [png, pdf], text: "", html: "" })).toEqual([{ kind: "images", files: [png] }, { kind: "pdf", files: [pdf] }]);
    // some systems give a PDF no type: go by its name
    const named = new File(["%PDF"], "worksheet.PDF", { type: "" });
    expect(classifyClipboard({ files: [named], text: "", html: "" })).toEqual([{ kind: "pdf", files: [named] }]);
  });

  it("pages go one below another, like a document", async () => {
    const deps: ImageDeps = {
      decode: async () => ({ width: 1700, height: 2200 }),
      encode: async () => new Blob(["x"], { type: "image/webp" }),
      putBlob: async () => {},
    };
    await addImages(tab, [png, png, png], { x: 100, y: 50 }, deps, { column: true, width: 600 });
    const pages = Object.values(boardStore.getState().items).filter((i): i is ImageItem => i.kind === "image").sort((a, b) => a.y - b.y);
    expect(pages.map((p) => p.x)).toEqual([100, 100, 100]);
    expect(pages[0].y).toBe(50);
    expect(pages[0].w).toBe(600);
    expect(pages[0].h).toBe(Math.round(600 * 2200 / 1700));
    expect(pages[1].y).toBeGreaterThan(pages[0].y + pages[0].h);
    expect(pages[2].y - pages[1].y).toBe(pages[1].y - pages[0].y);
  });

  it("pages are rendered sharp enough to write on, without going past the picture size limit", () => {
    // a letter page is 612 x 792 points
    expect(pdfPageSize(612, 792)).toEqual({ scale: 2500 / 792, w: 1932, h: 2500 });
    // a slide (wide) is limited by its width
    expect(pdfPageSize(960, 540).w).toBe(2500);
    // a tiny page isn't blown up beyond 4x
    expect(pdfPageSize(100, 100).scale).toBe(4);
  });
});
