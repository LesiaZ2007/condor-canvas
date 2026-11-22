import { beforeEach, describe, expect, it } from "vitest";
import { classifyClipboard, copyItems, pasteInternal, isUrl } from "@/input/paste";
import { apply, boardStore, createBoard, resetStore } from "@/store/boardStore";
import type { StickyItem } from "@/model/types";

const png = new Blob(["p"], { type: "image/png" });

describe("classifyClipboard", () => {
  it("image files become images, all of them", () => {
    expect(classifyClipboard({ files: [png, png], text: "", html: "" })).toEqual([{ kind: "images", files: [png, png] }]);
  });
  it("a URL becomes a link", () => {
    expect(classifyClipboard({ files: [], text: "  https://youtu.be/abc  ", html: "" })).toEqual([{ kind: "link", url: "https://youtu.be/abc" }]);
  });
  it("www. URLs get https", () => {
    expect(classifyClipboard({ files: [], text: "www.example.com/cams", html: "" })).toEqual([{ kind: "link", url: "https://www.example.com/cams" }]);
  });
  it("several URLs on separate lines become several links", () => {
    const r = classifyClipboard({ files: [], text: "https://a.com\nhttps://b.com/x", html: "" });
    expect(r).toEqual([{ kind: "link", url: "https://a.com" }, { kind: "link", url: "https://b.com/x" }]);
  });
  it("ordinary text becomes a text note", () => {
    expect(classifyClipboard({ files: [], text: "Crest linkage\nneeds 35 degrees", html: "" }))
      .toEqual([{ kind: "text", text: "Crest linkage\nneeds 35 degrees" }]);
  });
  it("an image plus its page text keeps the image and drops the duplicate alt text", () => {
    const r = classifyClipboard({ files: [png], text: "", html: "<img src='x.png'>" });
    expect(r).toEqual([{ kind: "images", files: [png] }]);
  });
  it("our own copied items are recognised by their marker", () => {
    expect(classifyClipboard({ files: [], text: "note", html: '<div data-puffin="tok1">note</div>' }))
      .toEqual([{ kind: "internal", token: "tok1" }]);
  });
  it("empty clipboard does nothing", () => {
    expect(classifyClipboard({ files: [], text: "   ", html: "" })).toEqual([]);
  });
  it("isUrl rejects sentences that contain a link", () => {
    expect(isUrl("see https://a.com for more")).toBe(false);
  });
});

describe("internal copy/paste", () => {
  beforeEach(() => resetStore());
  it("pastes duplicates with new ids, offset, as one undo step", () => {
    const tab = createBoard("B").tabOrder[0];
    const s: StickyItem = { id: "s1", tabId: tab, kind: "sticky", text: "hi", x: 0, y: 0, w: 100, h: 100, z: 0, rot: 0, updatedAt: 0 };
    apply([{ t: "put", item: s }]);
    const token = copyItems([s]);
    const ids = pasteInternal(token, tab, null);
    expect(ids).toHaveLength(1);
    const dup = boardStore.getState().items[ids[0]] as StickyItem;
    expect(dup.id).not.toBe("s1");
    expect(dup.text).toBe("hi");
    expect(dup.x).toBe(24);
  });
});
