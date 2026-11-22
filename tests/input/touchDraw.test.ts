import { describe, expect, it, vi } from "vitest";
import { createPointerRouter, type PointerLike } from "@/input/pointerRouter";

const ev = (o: Partial<PointerLike>): PointerLike =>
  ({ pointerId: 1, pointerType: "touch", x: 0, y: 0, pressure: 0.5, buttons: 1, timeStamp: 0, ...o });

function setup(touchDraws: boolean) {
  const h = {
    onToolDown: vi.fn(), onToolMove: vi.fn(), onToolUp: vi.fn(), onToolCancel: vi.fn(),
    onPan: vi.fn(), onPinch: vi.fn(), onTwoFingerTap: vi.fn(), onPenSeen: vi.fn(),
  };
  return { h, r: createPointerRouter(h, { touchDraws: () => touchDraws }) };
}

describe("touch on devices without a pen", () => {
  it("one finger uses the tool", () => {
    const { h, r } = setup(true);
    r.down(ev({}));
    r.move(ev({ x: 20 }));
    r.up(ev({ x: 20 }));
    expect(h.onToolDown).toHaveBeenCalledOnce();
    expect(h.onToolMove).toHaveBeenCalledOnce();
    expect(h.onToolUp).toHaveBeenCalledOnce();
    expect(h.onPan).not.toHaveBeenCalled();
  });

  it("a second finger cancels the stroke and pinches instead", () => {
    const { h, r } = setup(true);
    r.down(ev({ pointerId: 1, x: 0, timeStamp: 0 }));
    r.move(ev({ pointerId: 1, x: 3, timeStamp: 20 }));
    r.down(ev({ pointerId: 2, x: 100, timeStamp: 60 }));
    r.move(ev({ pointerId: 2, x: 200, timeStamp: 90 }));
    expect(h.onToolCancel).toHaveBeenCalledOnce();
    expect(h.onToolUp).not.toHaveBeenCalled();
    expect(h.onPinch).toHaveBeenCalled();
  });

  it("two fingers together pan and zoom without touching the tool", () => {
    const { h, r } = setup(true);
    r.down(ev({ pointerId: 1, x: 0 }));
    r.down(ev({ pointerId: 2, x: 100 }));
    r.move(ev({ pointerId: 2, x: 150 }));
    expect(h.onPinch).toHaveBeenCalled();
  });

  it("a tool can hand a touch back as a pan (e.g. select on empty board)", () => {
    const { h, r } = setup(true);
    h.onToolDown.mockReturnValue("pan");
    r.down(ev({ x: 0, y: 0 }));
    r.move(ev({ x: 12, y: 5 }));
    expect(h.onPan).toHaveBeenCalledWith(12, 5);
    expect(h.onToolMove).not.toHaveBeenCalled();
  });

  it("when finger drawing is off, touch still pans", () => {
    const { h, r } = setup(false);
    r.down(ev({ x: 0 }));
    r.move(ev({ x: 10 }));
    expect(h.onPan).toHaveBeenCalledWith(10, 0);
    expect(h.onToolDown).not.toHaveBeenCalled();
  });

  it("reports the first pen it sees", () => {
    const { h, r } = setup(true);
    r.down(ev({ pointerType: "pen" }));
    expect(h.onPenSeen).toHaveBeenCalledOnce();
  });
});
