import { describe, expect, it } from "vitest";
import { lengthPx, angleDeg, calibrate, formatLength, formatAngle } from "@/items/measure";

// points are fractions of the photo; the photo is 2000 × 1000 px
const W = 2000, H = 1000;

describe("ruler", () => {
  it("measures in the photo's own pixels, so wide photos aren't distorted", () => {
    expect(lengthPx({ x: 0, y: 0 }, { x: 0.5, y: 0 }, W, H)).toBe(1000);
    expect(lengthPx({ x: 0, y: 0 }, { x: 0, y: 0.5 }, W, H)).toBe(500);
    expect(lengthPx({ x: 0, y: 0 }, { x: 0.15, y: 0.4 }, W, H)).toBeCloseTo(500);
  });

  it("without a scale, lengths read in pixels", () => {
    expect(formatLength(512.4)).toBe("512 px");
  });

  it("one known length sets the scale for every line", () => {
    const scale = calibrate(800, 40, "mm");
    expect(scale).toEqual({ perPx: 0.05, unit: "mm" });
    expect(formatLength(200, scale)).toBe("10.0 mm");
    expect(formatLength(20000, scale)).toBe("1000 mm");
  });

  it("ignores a scale that can't be right", () => {
    expect(calibrate(0, 40, "mm")).toBeNull();
    expect(calibrate(100, -2, "mm")).toBeNull();
    expect(calibrate(100, Number.NaN, "mm")).toBeNull();
  });
});

describe("protractor", () => {
  it("measures the angle between two arms from a shared corner", () => {
    expect(angleDeg({ x: 0.75, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0 }, W, H)).toBeCloseTo(90);
    expect(angleDeg({ x: 0.75, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.25, y: 0.5 }, W, H)).toBeCloseTo(180);
  });

  it("uses true pixels, so a 45° line on a wide photo still reads 45°", () => {
    // 250 px right and 250 px up on a 2000 × 1000 photo
    expect(angleDeg({ x: 0.625, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.625, y: 0.25 }, W, H)).toBeCloseTo(45);
  });

  it("reads to a tenth of a degree", () => {
    expect(formatAngle(37.26)).toBe("37.3°");
  });
});
