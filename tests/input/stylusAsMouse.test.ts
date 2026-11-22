import { describe, expect, it, vi } from "vitest";
import { createPointerRouter, createStylusFix, type PointerLike } from "@/input/pointerRouter";

const ev = (o: Partial<PointerLike>): PointerLike =>
  ({ pointerId: 1, pointerType: "mouse", x: 0, y: 0, pressure: 0.5, buttons: 0, timeStamp: 0, ...o });

function setup(touchFirst: boolean, penSeen: boolean) {
  const h = { onToolDown: vi.fn(), onToolMove: vi.fn(), onToolUp: vi.fn(), onPan: vi.fn(), onPinch: vi.fn(), onTwoFingerTap: vi.fn() };
  const r = createPointerRouter(h);
  const fix = createStylusFix({ touchFirst: () => touchFirst, penSeen: () => penSeen });
  return { h, r, fix };
}

describe("Chrome on Android reports an S Pen with its button held as a right-button mouse", () => {
  it("on a touch tablet that has used a pen, that 'right-drag' erases instead of panning", () => {
    const { h, r, fix } = setup(true, true);
    r.down(fix(ev({ buttons: 2, timeStamp: 100 }), "down"));
    expect(r.erasing()).toBe(true);
    r.move(fix(ev({ buttons: 2, x: 40, timeStamp: 120 }), "move"));
    expect(h.onPan).not.toHaveBeenCalled();
    expect(h.onToolMove).toHaveBeenCalled();
    r.up(fix(ev({ buttons: 0, x: 40, timeStamp: 140 }), "up"));
    expect(r.erasing()).toBe(false);
    expect(h.onToolUp).toHaveBeenCalled();
    // the board isn't left thinking the pen is still down: a finger works again afterwards
    r.down({ ...ev({ pointerId: 7, pointerType: "touch", buttons: 1, timeStamp: 500 }) });
    r.move({ ...ev({ pointerId: 7, pointerType: "touch", buttons: 1, x: 30, timeStamp: 520 }) });
    expect(h.onPan).toHaveBeenCalled();
  });

  it("right after the pen hovered or drew, it counts as the pen on any device", () => {
    const { r, fix } = setup(false, false);
    fix(ev({ pointerType: "pen", buttons: 0, timeStamp: 1000 }), "move"); // hovering
    r.down(fix(ev({ buttons: 2, timeStamp: 1500 }), "down"));
    expect(r.erasing()).toBe(true);
  });

  it("a real mouse on a laptop still pans with its right button", () => {
    const { h, r, fix } = setup(false, true);
    r.down(fix(ev({ buttons: 2, timeStamp: 100 }), "down"));
    r.move(fix(ev({ buttons: 2, x: 30, timeStamp: 120 }), "move"));
    expect(h.onPan).toHaveBeenCalled();
    expect(r.erasing()).toBe(false);
  });

  it("a plain left-button press is left alone", () => {
    const { r, fix } = setup(true, true);
    const e = fix(ev({ buttons: 1, timeStamp: 100 }), "down");
    expect(e.pointerType).toBe("mouse");
    r.down(e);
    expect(r.erasing()).toBe(false);
  });
});
