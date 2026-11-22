import { describe, expect, it, vi } from "vitest";
import { createButtonHover, createMenuTaps, createPointerRouter, type PointerLike } from "@/input/pointerRouter";

/*
 * Measured on Lesia's Galaxy tablet (Chrome 158, /pen-check): with the S Pen's side button held
 * there is no pointerdown at all. The pen only sends pointermove with pointerType "pen",
 * buttons=1 and pressure 0, the same whether it touches the glass or hovers. Taps with the
 * button held arrive only as contextmenu events.
 */
const pen = (o: Partial<PointerLike>): PointerLike =>
  ({ pointerId: 1, pointerType: "pen", x: 0, y: 0, pressure: 0, buttons: 0, timeStamp: 0, ...o });

function setup() {
  const h = { onToolDown: vi.fn(), onToolMove: vi.fn(), onToolUp: vi.fn(), onPan: vi.fn(), onPinch: vi.fn(), onTwoFingerTap: vi.fn(), onPenDoubleTap: vi.fn() };
  const r = createPointerRouter(h);
  const hover = createButtonHover();
  const feed = (e: PointerLike) => { for (const a of hover.move(e)) r[a.phase](a.e); };
  return { h, r, hover, feed };
}

describe("S Pen side button that arrives as hovering with a button flag", () => {
  it("moving with the button held erases along the way, and letting go ends it", () => {
    const { h, r, feed } = setup();
    feed(pen({ buttons: 0, timeStamp: 0 }));
    feed(pen({ buttons: 1, x: 0, timeStamp: 10 }));
    expect(r.erasing()).toBe(true);
    feed(pen({ buttons: 1, x: 40, timeStamp: 30 }));
    feed(pen({ buttons: 1, x: 80, timeStamp: 50 }));
    expect(h.onToolDown).toHaveBeenCalledTimes(1);
    expect(h.onToolDown.mock.calls[0][0]).toMatchObject({ pointerType: "pen", buttons: 2 });
    expect(h.onToolMove).toHaveBeenCalled();
    feed(pen({ buttons: 0, x: 80, timeStamp: 70 }));
    expect(h.onToolUp).toHaveBeenCalledTimes(1);
    expect(r.erasing()).toBe(false);
    expect(r.busy()).toBe(true); // just ended: no menu straight after
  });

  it("pressing and releasing the button without moving erases nothing", () => {
    const { h, r, feed } = setup();
    feed(pen({ buttons: 1, timeStamp: 10 }));
    feed(pen({ buttons: 1, x: 3, timeStamp: 400 }));
    feed(pen({ buttons: 0, x: 3, timeStamp: 600 }));
    expect(h.onToolDown).not.toHaveBeenCalled();
    expect(h.onToolUp).not.toHaveBeenCalled();
    expect(h.onPenDoubleTap).not.toHaveBeenCalled();
    expect(r.erasing()).toBe(false);
  });

  it("the pen leaving the board ends the erase", () => {
    const { h, r, hover, feed } = setup();
    feed(pen({ buttons: 1, timeStamp: 10 }));
    feed(pen({ buttons: 1, x: 50, timeStamp: 30 }));
    for (const a of hover.end(pen({ x: 50, timeStamp: 40 }))) r[a.phase](a.e);
    expect(h.onToolUp).toHaveBeenCalledTimes(1);
    expect(r.erasing()).toBe(false);
  });

  it("a real pen press and plain hovering are left alone", () => {
    const { h, hover, feed } = setup();
    feed(pen({ buttons: 0, x: 20, timeStamp: 10 }));
    expect(hover.move(pen({ pointerType: "touch", buttons: 1, timeStamp: 20 }))).toEqual([]);
    expect(hover.move(pen({ pointerType: "mouse", buttons: 1, timeStamp: 20 }))).toEqual([]);
    expect(h.onToolDown).not.toHaveBeenCalled();
  });

  it("knows a context menu right now comes from the pen's button", () => {
    const { hover, feed } = setup();
    expect(hover.recent(5)).toBe(false);
    feed(pen({ buttons: 1, timeStamp: 10 }));
    expect(hover.recent(3000)).toBe(true); // button still held
    feed(pen({ buttons: 0, timeStamp: 3000 }));
    expect(hover.recent(3500)).toBe(true);
    expect(hover.recent(4500)).toBe(false);
  });
});

describe("taps with the side button held arrive as context menus", () => {
  it("two quick ones undo; one alone does nothing", () => {
    const undo = vi.fn();
    const tap = createMenuTaps(undo);
    tap(1000);
    expect(undo).not.toHaveBeenCalled();
    tap(1400);
    expect(undo).toHaveBeenCalledTimes(1);
    tap(1600); // a third tap starts a new pair
    expect(undo).toHaveBeenCalledTimes(1);
    tap(3000);
    expect(undo).toHaveBeenCalledTimes(1);
  });
});
