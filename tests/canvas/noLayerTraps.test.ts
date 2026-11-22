// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Each backdrop blur on the board makes its own compositor layer, and everything overlapping it gets one
// too: a board with 150 taped photos had 537 layers and panned at ~3 frames a second while zoomed out.
describe("board styles stay cheap to pan", () => {
  it("no backdrop blurs in the app's styles", () => {
    for (const f of ["app/globals.css", "app/panels.css"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/backdrop-filter/);
    }
  });
});
