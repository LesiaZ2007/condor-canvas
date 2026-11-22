import { beforeEach, describe, expect, it } from "vitest";
import { blocksToHtml, parseEditable, plainOf } from "@/items/textDoc";
import { beginEdit, commitEdit, endEdit, newDraft, editStore } from "@/items/textEditing";
import { boardStore, createBoard, resetStore, undo } from "@/store/boardStore";
import type { TextItem } from "@/model/types";

const el = (html: string) => { const d = document.createElement("div"); d.innerHTML = html; return d; };

describe("textDoc", () => {
  it("'# ' at the start of a line makes a heading", () => {
    expect(parseEditable(el("<div># Crest linkage</div>"))).toEqual([{ type: "h", spans: [{ text: "Crest linkage" }] }]);
  });
  it("'- ' makes a list item", () => {
    expect(parseEditable(el("<div>- one</div>"))).toEqual([{ type: "li", spans: [{ text: "one" }] }]);
  });
  it("bold survives a round trip", () => {
    const blocks = [{ type: "p" as const, spans: [{ text: "keep the " }, { text: "follower", bold: true }, { text: " light" }] }];
    expect(parseEditable(el(blocksToHtml(blocks)))).toEqual(blocks);
  });
  it("italic, underline and strikethrough survive a round trip", () => {
    const blocks = [{ type: "p" as const, spans: [{ text: "a", italic: true }, { text: "b", underline: true }, { text: "c", strike: true }, { text: "d", bold: true, italic: true }] }];
    expect(parseEditable(el(blocksToHtml(blocks)))).toEqual(blocks);
  });
  it("reads <em>, <u> and <s> from pasted or edited html", () => {
    expect(parseEditable(el("<div><em>x</em><u>y</u><s>z</s></div>"))).toEqual([
      { type: "p", spans: [{ text: "x", italic: true }, { text: "y", underline: true }, { text: "z", strike: true }] },
    ]);
  });
  it("headings and lists round trip", () => {
    const blocks = [{ type: "h" as const, spans: [{ text: "Cams" }] }, { type: "li" as const, spans: [{ text: "a" }] }, { type: "li" as const, spans: [{ text: "b" }] }];
    expect(parseEditable(el(blocksToHtml(blocks)))).toEqual(blocks);
  });
  it("plain lines without wrappers become paragraphs", () => {
    expect(parseEditable(el("first<br>second"))).toEqual([
      { type: "p", spans: [{ text: "first" }] }, { type: "p", spans: [{ text: "second" }] },
    ]);
  });
});

describe("text editing sessions", () => {
  let tab: string;
  beforeEach(() => { resetStore(); tab = createBoard("B").tabOrder[0]; });
  const notes = () => Object.values(boardStore.getState().items).filter((i): i is TextItem => i.kind === "text");

  it("a new note left empty leaves nothing behind", () => {
    const d = newDraft("text", tab, { x: 0, y: 0 });
    beginEdit(d);
    endEdit(d.id, true);
    expect(notes()).toHaveLength(0);
    expect(editStore.getState().draft).toBeNull();
  });

  it("typing in a new note is one undo step that removes the note", () => {
    const d = newDraft("text", tab, { x: 0, y: 0 });
    const s = beginEdit(d);
    commitEdit(s, { doc: [{ type: "p", spans: [{ text: "c" }] }] });
    commitEdit(s, { doc: [{ type: "p", spans: [{ text: "crest" }] }] });
    endEdit(d.id, false);
    expect(plainOf(notes()[0].doc)).toBe("crest");
    undo();
    expect(notes()).toHaveLength(0);
  });

  it("editing an existing note then undo restores the previous text in one step", () => {
    const d = newDraft("text", tab, { x: 0, y: 0 });
    const s1 = beginEdit(d);
    commitEdit(s1, { doc: [{ type: "p", spans: [{ text: "old" }] }] });
    endEdit(d.id, false);
    const s2 = beginEdit(notes()[0]);
    commitEdit(s2, { doc: [{ type: "p", spans: [{ text: "ne" }] }] });
    commitEdit(s2, { doc: [{ type: "p", spans: [{ text: "new" }] }] });
    endEdit(d.id, false);
    undo();
    expect(plainOf(notes()[0].doc)).toBe("old");
  });

  it("clearing an existing note's text deletes the note", () => {
    const d = newDraft("text", tab, { x: 0, y: 0 });
    const s = beginEdit(d);
    commitEdit(s, { doc: [{ type: "p", spans: [{ text: "x" }] }] });
    endEdit(d.id, false);
    beginEdit(notes()[0]);
    endEdit(d.id, true);
    expect(notes()).toHaveLength(0);
  });
});
