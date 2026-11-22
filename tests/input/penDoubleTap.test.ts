import { describe, expect, it, vi } from "vitest";
import { createPointerRouter, type PointerLike } from "@/input/pointerRouter";

const ev = (o: Partial<PointerLike>): PointerLike =>
  ({ pointerId: 1, pointerType: "pen", x: 100, y: 100, pressure: 0.5, buttons: 3, timeStamp: 0, ...o });

function setup() {
  const h = { onToolDown: vi.fn(), onToolMove: vi.fn(), onToolUp: vi.fn(), onPan: vi.fn(), onPinch: vi.fn(), onTwoFingerTap: vi.fn(), onPenDoubleTap: vi.fn() };
  return { h, r: createPointerRouter(h) };
}
const tap = (r: ReturnType<typeof setup>["r"], t: number) => {
  r.down(ev({ timeStamp: t }));
  r.up(ev({ buttons: 0, timeStamp: t + 80 }));
};

describe("double-tap with the S Pen side button held", () => {
  it("two quick taps with the button held undo, and erase nothing", () => {
    const { h, r } = setup();
    tap(r, 1000);
    tap(r, 1300);
    expect(h.onPenDoubleTap).toHaveBeenCalledTimes(1);
    expect(h.onToolDown).not.toHaveBeenCalled();
  });

  it("taps too far apart in time don't count", () => {
    const { h, r } = setup();
    tap(r, 1000);
    tap(r, 2000);
    expect(h.onPenDoubleTap).not.toHaveBeenCalled();
  });

  it("a button-held drag still erases from where it started", () => {
    const { h, r } = setup();
    r.down(ev({ timeStamp: 0 }));
    r.move(ev({ x: 103, timeStamp: 10 }));
    expect(h.onToolDown).not.toHaveBeenCalled(); // still could be a tap
    r.move(ev({ x: 130, timeStamp: 20 }));
    expect(h.onToolDown).toHaveBeenCalledWith(expect.objectContaining({ x: 100 }));
    expect(h.onToolMove).toHaveBeenCalledWith(expect.objectContaining({ x: 130 }));
    r.up(ev({ buttons: 0, x: 130, timeStamp: 30 }));
    expect(h.onToolUp).toHaveBeenCalledTimes(1);
  });

  it("a long press without moving isn't a tap", () => {
    const { h, r } = setup();
    r.down(ev({ timeStamp: 0 })); r.up(ev({ buttons: 0, timeStamp: 600 }));
    r.down(ev({ timeStamp: 700 })); r.up(ev({ buttons: 0, timeStamp: 780 }));
    expect(h.onPenDoubleTap).not.toHaveBeenCalled();
  });
});
