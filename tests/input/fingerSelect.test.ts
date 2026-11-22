import { beforeEach, describe, expect, it } from "vitest";
import { fingerPicked, penReturns, setTool, toolFor, toolStore } from "@/canvas/tools";

describe("fingers act as Select whatever tool is picked", () => {
  beforeEach(() => { toolStore.setState({ fingerDraw: "auto", penSeen: true }); setTool("pen"); });

  it("a finger uses Select with the pen, highlighter, text or any other tool; the pen uses the tool", () => {
    for (const t of ["pen", "highlighter", "text", "shape", "eraser", "sticky"] as const) {
      setTool(t);
      expect(toolFor("touch", false)).toBe("select");
      expect(toolFor("pen", false)).toBe(t);
    }
    expect(toolFor("pen", true)).toBe("eraser"); // side button
  });

  it("when fingers draw (a phone with no pen), a finger uses the tool", () => {
    toolStore.setState({ fingerDraw: "on" });
    expect(toolFor("touch", false)).toBe("pen");
  });

  it("a finger picking something switches the menu to Select; the pen then goes back to the tool", () => {
    setTool("highlighter");
    fingerPicked();
    expect(toolStore.getState().tool).toBe("select");
    penReturns();
    expect(toolStore.getState().tool).toBe("highlighter");
  });

  it("picking a tool by hand forgets where the finger came from", () => {
    setTool("pen");
    fingerPicked();
    setTool("select");
    penReturns();
    expect(toolStore.getState().tool).toBe("select");
  });
});
