import { beforeEach, describe, expect, it } from "vitest";
import { apply, boardStore, redo, resetStore, undo } from "@/store/boardStore";
import { beginEdit, commitEdit, endEdit, newDraft } from "@/items/textEditing";
import type { StickyItem } from "@/model/types";

describe("a note emptied while editing", () => {
  beforeEach(() => resetStore());

  it("undo then redo never brings back an empty note", () => {
    const d = newDraft("sticky", "t", { x: 0, y: 0 });
    const s = beginEdit(d);
    commitEdit(s, { text: "abc" });
    commitEdit(s, { text: "" });
    endEdit(d.id, true, s);
    expect(boardStore.getState().items[d.id]).toBeUndefined();
    undo();
    redo();
    expect(boardStore.getState().items[d.id]).toBeUndefined();
  });

  it("emptying an existing note can be undone back to its text", () => {
    const n: StickyItem = { id: "n", tabId: "t", kind: "sticky", text: "brass rod", x: 0, y: 0, w: 10, h: 10, z: 1, rot: 0, updatedAt: 0 };
    apply([{ t: "put", item: n }]);
    const s = beginEdit(n);
    commitEdit(s, { text: "" });
    endEdit(n.id, true, s);
    expect(boardStore.getState().items.n).toBeUndefined();
    undo();
    expect((boardStore.getState().items.n as StickyItem).text).toBe("brass rod");
    redo();
    expect(boardStore.getState().items.n).toBeUndefined();
  });
});
