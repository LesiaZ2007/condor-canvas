import { beforeEach, describe, expect, it } from "vitest";
import { addImages, fitWithin, type ImageDeps } from "@/items/images";
import { boardStore, createBoard, resetStore } from "@/store/boardStore";
import type { ImageItem } from "@/model/types";

let tab: string;
beforeEach(() => { resetStore(); tab = createBoard("B").tabOrder[0]; });

function fakeDeps() {
  const stored: { key: string; blob: Blob }[] = [];
  const deps: ImageDeps = {
    decode: async (b) => ({ width: Number((b as Blob & { w?: number }).w ?? 8000), height: Number((b as Blob & { h?: number }).h ?? 6000) }),
    encode: async (_src, w, h) => Object.assign(new Blob(["x"], { type: "image/webp" }), { w, h }),
    putBlob: async (key, blob) => { stored.push({ key, blob }); },
  };
  return { deps, stored };
}
const photo = (w: number, h: number) => Object.assign(new Blob(["big"], { type: "image/jpeg" }), { w, h });
const images = () => Object.values(boardStore.getState().items).filter((i): i is ImageItem => i.kind === "image");

describe("images", () => {
  it("fitWithin keeps small images and shrinks big ones to 2500 on the long edge", () => {
    expect(fitWithin(4000, 3000)).toEqual({ w: 2500, h: 1875 });
    expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 });
    expect(fitWithin(3000, 6000)).toEqual({ w: 1250, h: 2500 });
  });

  it("a 12 MP phone photo is stored downscaled, never the original", async () => {
    const { deps, stored } = fakeDeps();
    const original = photo(8000, 6000);
    await addImages(tab, [original], { x: 0, y: 0 }, deps);
    expect(stored).toHaveLength(1);
    expect(stored[0].blob).not.toBe(original);
    const b = stored[0].blob as Blob & { w: number; h: number };
    expect(Math.max(b.w, b.h)).toBeLessThanOrEqual(2500);
    expect(images()[0]).toMatchObject({ naturalW: 2500, naturalH: 1875, blobKey: stored[0].key });
    expect(images()[0].w).toBeLessThanOrEqual(480);
  });

  it("several images are placed in a row without overlapping", async () => {
    const { deps } = fakeDeps();
    await addImages(tab, [photo(1000, 800), photo(600, 900), photo(1200, 400)], { x: 100, y: 100 }, deps);
    const [a, b, c] = images().sort((p, q) => p.x - q.x);
    expect(a.x + a.w).toBeLessThanOrEqual(b.x);
    expect(b.x + b.w).toBeLessThanOrEqual(c.x);
  });

  it("adding a batch of images is a single undo step", async () => {
    const { deps } = fakeDeps();
    await addImages(tab, [photo(100, 100), photo(100, 100)], { x: 0, y: 0 }, deps);
    const { undo } = await import("@/store/boardStore");
    undo();
    expect(images()).toHaveLength(0);
  });
});
