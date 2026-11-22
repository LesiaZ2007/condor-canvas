import { describe, expect, it } from "vitest";
import { fingersUseTool, toolStore } from "@/canvas/tools";

describe("fingers with the Select tool", () => {
  it("after a pen has been used, fingers still move things in Select, but never draw", () => {
    toolStore.setState({ fingerDraw: "auto", penSeen: true, tool: "select" });
    expect(fingersUseTool()).toBe(true);
    toolStore.setState({ tool: "pen" });
    expect(fingersUseTool()).toBe(false);
    toolStore.setState({ tool: "highlighter" });
    expect(fingersUseTool()).toBe(false);
    toolStore.setState({ fingerDraw: "on", tool: "pen" });
    expect(fingersUseTool()).toBe(true);
  });
});
