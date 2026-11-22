import { describe, expect, it } from "vitest";
import { searchItems, textOf } from "@/search/search";
import type { Item } from "@/model/types";

const base = { x: 0, y: 0, w: 100, h: 50, z: 0, rot: 0, updatedAt: 0 };
const items: Item[] = [
  { ...base, id: "n1", tabId: "t1", kind: "text", doc: [{ type: "h", spans: [{ text: "Hoopoe " }, { text: "crest", bold: true }] }, { type: "p", spans: [{ text: "cam timing notes" }] }] },
  { ...base, id: "s1", tabId: "t1", kind: "sticky", text: "Buy brass rod" },
  { ...base, id: "l1", tabId: "t2", kind: "link", url: "https://example.org/automata", title: "Automaton mechanisms", site: "Example" },
  { ...base, id: "v1", tabId: "t2", kind: "link", url: "https://youtu.be/x", title: "Wing flap", moments: [{ id: "m", t: 75, text: "Café cam detail" }] },
  { ...base, id: "f1", tabId: "t2", kind: "frame", name: "Gears" },
  { ...base, id: "i1", tabId: "t1", kind: "image", blobKey: "b", naturalW: 1, naturalH: 1, label: "Crest sketch" },
  { ...base, id: "k1", tabId: "t1", kind: "ink", strokes: [] },
  { ...base, id: "s2", tabId: "t1", kind: "sticky", text: "Cam shapes" },
];
const where = { t1: { boardId: "b1", tabName: "Research" }, t2: { boardId: "b1", tabName: "Links" } };

describe("search", () => {
  it("finds words inside typed notes, ignoring formatting and case", () => {
    expect(searchItems("hoopoe CREST", items, where).map((r) => r.itemId)).toEqual(["n1"]);
  });

  it("every word must match, in any order", () => {
    expect(searchItems("timing cam", items, where).map((r) => r.itemId)).toEqual(["n1"]);
    expect(searchItems("timing brass", items, where)).toEqual([]);
  });

  it("covers stickies, link titles and sites, image labels and area names", () => {
    expect(searchItems("brass", items, where)[0].itemId).toBe("s1");
    expect(searchItems("mechanisms", items, where)[0].itemId).toBe("l1");
    expect(searchItems("gears", items, where)[0]).toMatchObject({ itemId: "f1", kind: "area" });
    expect(searchItems("sketch", items, where)[0].itemId).toBe("i1");
  });

  it("finds video moments and says when they are", () => {
    const r = searchItems("cafe", items, where)[0];
    expect(r).toMatchObject({ itemId: "v1", snippet: "1:15 Café cam detail" });
  });

  it("titles and names rank above body text", () => {
    expect(searchItems("cam", items, where)[0].itemId).toBe("s2");
    expect(searchItems("cam", items, where).map((r) => r.itemId).sort()).toEqual(["n1", "s2", "v1"]);
  });

  it("says where each result lives", () => {
    expect(searchItems("brass", items, where)[0]).toMatchObject({ tabId: "t1", boardId: "b1", tabName: "Research" });
  });

  it("skips items whose tab no longer exists, ink, and empty queries", () => {
    expect(searchItems("brass", items, { t2: where.t2 })).toEqual([]);
    expect(searchItems("   ", items, where)).toEqual([]);
    expect(textOf(items.find((i) => i.kind === "ink")!)).toEqual({ title: "", body: "" });
  });
});
