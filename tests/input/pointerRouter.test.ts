import { describe, expect, it, vi } from "vitest";
import { createPointerRouter, type PointerLike } from "@/input/pointerRouter";

const ev = (o: Partial<PointerLike>): PointerLike =>
  ({ pointerId: 1, pointerType: "pen", x: 0, y: 0, pressure: 0.5, buttons: 1, timeStamp: 0, ...o });

function setup() {
  const h = {
    onToolDown: vi.fn(), onToolMove: vi.fn(), onToolUp: vi.fn(),
    onPan: vi.fn(), onPinch: vi.fn(), onTwoFingerTap: vi.fn(),
  };
  return { h, r: createPointerRouter(h) };
}

describe("pointerRouter", () => {
  it("routes the pen to the tool", () => {
    const { h, r } = setup();
    r.down(ev({}));
    r.move(ev({ x: 5 }));
    r.up(ev({ x: 5 }));
    expect(h.onToolDown).toHaveBeenCalledOnce();
    expect(h.onToolMove).toHaveBeenCalledOnce();
    expect(h.onToolUp).toHaveBeenCalledOnce();
  });

  it("ignores touches while the pen is down (palm rejection)", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 1 }));
    r.down(ev({ pointerId: 7, pointerType: "touch", x: 100, y: 100 }));
    r.move(ev({ pointerId: 7, pointerType: "touch", x: 160, y: 140 }));
    r.up(ev({ pointerId: 7, pointerType: "touch" }));
    expect(h.onPan).not.toHaveBeenCalled();
    expect(h.onPinch).not.toHaveBeenCalled();
    expect(h.onToolDown).toHaveBeenCalledOnce();
  });

  it("one finger pans", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 2, pointerType: "touch", x: 10, y: 10 }));
    r.move(ev({ pointerId: 2, pointerType: "touch", x: 30, y: 5 }));
    expect(h.onPan).toHaveBeenCalledWith(20, -5);
    expect(h.onToolDown).not.toHaveBeenCalled();
  });

  it("a quick two-finger tap fires once and does not pinch", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 2, pointerType: "touch", x: 0, y: 0, timeStamp: 0 }));
    r.down(ev({ pointerId: 3, pointerType: "touch", x: 100, y: 0, timeStamp: 10 }));
    r.up(ev({ pointerId: 2, pointerType: "touch", x: 0, y: 0, timeStamp: 120 }));
    r.up(ev({ pointerId: 3, pointerType: "touch", x: 100, y: 0, timeStamp: 130 }));
    expect(h.onTwoFingerTap).toHaveBeenCalledOnce();
    expect(h.onPinch).not.toHaveBeenCalled();
  });

  it("two fingers moving apart pinch by the distance ratio", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 2, pointerType: "touch", x: 0, y: 0 }));
    r.down(ev({ pointerId: 3, pointerType: "touch", x: 100, y: 0 }));
    r.move(ev({ pointerId: 3, pointerType: "touch", x: 200, y: 0 }));
    const [center, factor] = h.onPinch.mock.calls[0];
    expect(factor).toBeCloseTo(2);
    expect(center).toEqual({ x: 100, y: 0 });
  });

  it("middle mouse drag pans instead of using the tool", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 9, pointerType: "mouse", buttons: 4, x: 0, y: 0 }));
    r.move(ev({ pointerId: 9, pointerType: "mouse", buttons: 4, x: 8, y: 3 }));
    expect(h.onPan).toHaveBeenCalledWith(8, 3);
    expect(h.onToolDown).not.toHaveBeenCalled();
  });

  it("right mouse drag pans instead of using the tool", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 9, pointerType: "mouse", buttons: 2, x: 0, y: 0 }));
    r.move(ev({ pointerId: 9, pointerType: "mouse", buttons: 2, x: -6, y: 9 }));
    expect(h.onPan).toHaveBeenCalledWith(-6, 9);
    expect(h.onToolDown).not.toHaveBeenCalled();
  });

  it("left mouse uses the tool, and pans while space is held", () => {
    const { h, r } = setup();
    r.down(ev({ pointerId: 9, pointerType: "mouse", buttons: 1 }));
    r.up(ev({ pointerId: 9, pointerType: "mouse" }));
    expect(h.onToolDown).toHaveBeenCalledOnce();
    r.setSpaceHeld(true);
    r.down(ev({ pointerId: 9, pointerType: "mouse", buttons: 1, x: 0 }));
    r.move(ev({ pointerId: 9, pointerType: "mouse", buttons: 1, x: 4 }));
    expect(h.onPan).toHaveBeenCalledWith(4, 0);
  });
});
