import { describe, expect, it, vi } from "vitest";
import { createPointerRouter, isPenEraser, type PointerLike } from "@/input/pointerRouter";

const ev = (o: Partial<PointerLike>): PointerLike =>
  ({ pointerId: 1, pointerType: "pen", x: 0, y: 0, pressure: 0.5, buttons: 1, timeStamp: 0, ...o });

function setup() {
  const h = { onToolDown: vi.fn(), onToolMove: vi.fn(), onToolUp: vi.fn(), onPan: vi.fn(), onPinch: vi.fn(), onTwoFingerTap: vi.fn() };
  return { h, r: createPointerRouter(h) };
}

describe("pen side button and eraser end", () => {
  it("a pen pressed with its side button held, or with its eraser end, erases", () => {
    expect(isPenEraser(ev({ buttons: 1 }))).toBe(false);
    expect(isPenEraser(ev({ buttons: 3 }))).toBe(true); // tip + side (barrel) button
    expect(isPenEraser(ev({ buttons: 2 }))).toBe(true);
    expect(isPenEraser(ev({ buttons: 32 }))).toBe(true); // eraser end
    expect(isPenEraser(ev({ pointerType: "mouse", buttons: 2 }))).toBe(false);
  });

  it("the whole stroke stays an eraser stroke, then the next stroke is back to normal", () => {
    const { h, r } = setup();
    r.down(ev({ buttons: 3 }));
    r.move(ev({ buttons: 1, x: 30 })); // button let go mid-stroke: still erasing until the pen lifts
    expect(r.erasing()).toBe(true);
    r.up(ev({ buttons: 0, x: 30 }));
    expect(r.erasing()).toBe(false);
    r.down(ev({ buttons: 1 }));
    expect(r.erasing()).toBe(false);
    expect(h.onToolDown).toHaveBeenCalledTimes(2);
  });

  it("the side button doesn't open the right-click menu just after erasing", () => {
    const { r } = setup();
    r.down(ev({ buttons: 3, timeStamp: 1000 }));
    r.up(ev({ buttons: 0, timeStamp: 1200 }));
    expect(r.recentlyErased(1400)).toBe(true);
    expect(r.recentlyErased(3000)).toBe(false);
  });

  it("a mouse right button still pans", () => {
    const { h, r } = setup();
    r.down(ev({ pointerType: "mouse", buttons: 2 }));
    r.move(ev({ pointerType: "mouse", buttons: 2, x: 30 }));
    expect(h.onPan).toHaveBeenCalled();
    expect(h.onToolDown).not.toHaveBeenCalled();
  });
});
