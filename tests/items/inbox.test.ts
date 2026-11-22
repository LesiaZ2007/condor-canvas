import { describe, expect, it } from "vitest";
import { entriesFromShare, addToInbox, removeFromInbox } from "@/items/inbox";
import type { Board } from "@/model/types";

const board: Board = { id: "b", name: "Hoopoe", themeId: "studio", tabOrder: ["t"], createdAt: 1, updatedAt: 1 };

describe("sharing into the inbox", () => {
  it("a shared page becomes a link entry with its title", () => {
    expect(entriesFromShare({ url: "https://en.wikipedia.org/wiki/Hoopoe", title: "Hoopoe" }))
      .toEqual([expect.objectContaining({ kind: "link", url: "https://en.wikipedia.org/wiki/Hoopoe", title: "Hoopoe" })]);
  });

  it("apps that put the link in the text (YouTube, many Android apps) still give a link", () => {
    const [e] = entriesFromShare({ text: "Check this out https://youtu.be/aqz-KE-bpKQ", title: "" });
    expect(e).toMatchObject({ kind: "link", url: "https://youtu.be/aqz-KE-bpKQ", note: "Check this out" });
  });

  it("plain shared text becomes a text entry", () => {
    expect(entriesFromShare({ text: "crest lifts on cam 2" })).toEqual([expect.objectContaining({ kind: "text", text: "crest lifts on cam 2" })]);
  });

  it("shared pictures become image entries", () => {
    expect(entriesFromShare({ blobKeys: ["k1", "k2"] }).map((e) => e.kind)).toEqual(["image", "image"]);
  });

  it("nothing shared means nothing added", () => {
    expect(entriesFromShare({ text: "  " })).toEqual([]);
  });

  it("entries go to the board's inbox, newest first, and can be removed", () => {
    const [a] = entriesFromShare({ text: "first" });
    const [b] = entriesFromShare({ text: "second" });
    const withTwo = addToInbox(addToInbox(board, [a]), [b]);
    expect(withTwo.inbox!.map((e) => e.text)).toEqual(["second", "first"]);
    expect(removeFromInbox(withTwo, b.id).inbox!.map((e) => e.text)).toEqual(["first"]);
  });
});
