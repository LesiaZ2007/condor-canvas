import { describe, expect, it } from "vitest";
import { themes, themeVars } from "@/theme/themes";

describe("themes", () => {
  it("studio desk uses the approved table values", () => {
    expect(themes.studio).toMatchObject({
      bg: "#f5f2ed", bar: "#ebe6df", dot: "#d9d2c7", ink: "#2e2a26", muted: "#857b70",
      card: "#ffffff", accent: "#24407a", pen: "#24407a", sticky: "#f4cdbd", radius: 4, tilt: true, gridStyle: "dots",
    });
  });

  it("clean and dusk exist with their approved bases", () => {
    expect(themes.clean).toMatchObject({ bg: "#f8f8f6", accent: "#4a63d0", sticky: "#cfe6d4", tilt: false });
    expect(themes.dusk).toMatchObject({ bg: "#2f3a4c", card: "#3a4659", pen: "#93deff", gridStyle: "lines" });
  });

  it("themeVars maps tokens to --pb css variables", () => {
    const v = themeVars("studio");
    expect(v["--cc-bg"]).toBe("#f5f2ed");
    expect(v["--cc-radius"]).toBe("4px");
  });
});
