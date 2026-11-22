import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, normalizeHex, pushRecent } from "@/ui/colors";
import { restyleSelection } from "@/select/restyle";
import type { TextItem } from "@/model/types";

describe("colour maths", () => {
  it("round-trips hex through hsv", () => {
    for (const hex of ["#24407a", "#b4573a", "#ffffff", "#000000", "#3d7a5c"]) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });
  it("pure red is hue 0, full saturation and value", () => {
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
  });
  it("accepts short and unprefixed hex, rejects junk", () => {
    expect(normalizeHex("f80")).toBe("#ff8800");
    expect(normalizeHex("#A8323E")).toBe("#a8323e");
    expect(normalizeHex("nope")).toBeNull();
  });
  it("recent colours keep the newest first, no repeats, at most 8", () => {
    let r: string[] = [];
    for (const c of ["#111111", "#222222", "#111111"]) r = pushRecent(r, c);
    expect(r).toEqual(["#111111", "#222222"]);
    for (let i = 0; i < 12; i++) r = pushRecent(r, `#0000${(i + 16).toString(16)}`);
    expect(r).toHaveLength(8);
  });
});

describe("text styles", () => {
  it("restyles a selected text note's font and size", () => {
    const t: TextItem = { id: "t1", tabId: "t", kind: "text", doc: [], x: 0, y: 0, w: 200, h: 40, z: 0, rot: 0, updatedAt: 0 };
    const ops = restyleSelection({ itemIds: ["t1"], strokeRefs: [] }, { t1: t }, { textFont: "serif", textSize: 22 });
    expect((ops[0] as { item: TextItem }).item).toMatchObject({ font: "serif", size: 22 });
  });
});
