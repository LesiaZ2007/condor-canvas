import { beforeEach, describe, expect, it } from "vitest";
import { restyleMergeKey, restyleSelection } from "@/select/restyle";
import { apply, boardStore, resetStore, sealHistory, undo } from "@/store/boardStore";
import type { StickyItem, TextItem } from "@/model/types";

const note: TextItem = { id: "n", tabId: "t", kind: "text", doc: [], size: 15, x: 0, y: 0, w: 100, h: 40, z: 0, rot: 0, updatedAt: 0 };
const sel = { itemIds: ["n"], strokeRefs: [] };

describe("one undo step per slider or colour drag", () => {
  beforeEach(() => { resetStore(); apply([{ t: "put", item: note }], { undoable: false }); });

  it("the same control on the same selection shares a key; other controls don't", () => {
    expect(restyleMergeKey(sel, { textSize: 16 })).toBe(restyleMergeKey(sel, { textSize: 30 }));
    expect(restyleMergeKey(sel, { textSize: 16 })).not.toBe(restyleMergeKey(sel, { textColor: "#000" }));
    expect(restyleMergeKey(sel, { textSize: 16 })).not.toBe(restyleMergeKey({ itemIds: ["m"], strokeRefs: [] }, { textSize: 16 }));
  });

  it("a whole drag undoes in one step, and the next drag is its own step", () => {
    const drag = (sizes: number[]) => {
      for (const v of sizes) apply(restyleSelection(sel, boardStore.getState().items, { textSize: v }), { mergeKey: restyleMergeKey(sel, { textSize: v }) });
      sealHistory();
    };
    drag([16, 18, 22, 26]);
    drag([30, 34]);
    undo();
    expect((boardStore.getState().items.n as TextItem).size).toBe(26);
    undo();
    expect((boardStore.getState().items.n as TextItem).size).toBe(15);
    expect(boardStore.getState().items.n).toBeDefined();
    void ({} as StickyItem);
  });
});
