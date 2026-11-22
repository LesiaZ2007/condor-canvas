import { describe, expect, it } from "vitest";
import { normRect, pixelCrop, detailItem, DETAIL_GAP } from "@/items/crop";
import type { ImageItem } from "@/model/types";

const photo: ImageItem = { id: "p", tabId: "t", kind: "image", blobKey: "k", naturalW: 2000, naturalH: 1000,
  x: 100, y: 50, w: 480, h: 240, z: 3, rot: 0, updatedAt: 0, frame: "polaroid", label: "Hoopoe" };

describe("crop a detail", () => {
  it("turns a dragged box into fractions of the picture, whichever way it was dragged", () => {
    expect(normRect({ x: 300, y: 150 }, { x: 100, y: 50 }, { w: 400, h: 200 })).toEqual({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
  });

  it("keeps the box inside the picture", () => {
    expect(normRect({ x: -50, y: -10 }, { x: 900, y: 100 }, { w: 400, h: 200 })).toEqual({ x: 0, y: 0, w: 1, h: 0.5 });
  });

  it("converts to whole pixels of the stored picture", () => {
    expect(pixelCrop({ x: 0.25, y: 0.1, w: 0.333, h: 0.5 }, 2000, 1000)).toEqual({ x: 500, y: 100, w: 666, h: 500 });
  });

  it("never asks for less than one pixel", () => {
    expect(pixelCrop({ x: 0.9999, y: 0, w: 0, h: 0 }, 2000, 1000)).toMatchObject({ w: 1, h: 1 });
  });

  it("places the detail beside its photo, linked back to it, with the detail's shape", () => {
    const d = detailItem(photo, { x: 500, y: 100, w: 400, h: 200 }, "d1", 9);
    expect(d).toMatchObject({ id: "d1", kind: "image", sourceId: "p", blobKey: expect.any(String), naturalW: 400, naturalH: 200, z: 9 });
    expect(d.x).toBe(photo.x + photo.w + DETAIL_GAP);
    expect(d.y).toBe(photo.y);
    expect(d.w / d.h).toBeCloseTo(2);
    expect(d.frame).toBe("polaroid");
    expect(d.label).toBeUndefined();
  });

  it("small details are shown bigger than they appeared on the photo", () => {
    const d = detailItem(photo, { x: 0, y: 0, w: 100, h: 100 }, "d2", 1);
    expect(d.w).toBeGreaterThanOrEqual(220);
  });
});
