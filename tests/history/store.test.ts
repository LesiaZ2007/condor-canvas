import { beforeEach, describe, expect, it } from "vitest";
import { listSnapshots, restoreSnapshot, takeSnapshot } from "@/history/store";
import { historyBlobKeys } from "@/history/db";
import { apply, boardStore, createBoard, undo } from "@/store/boardStore";
import { initApp } from "@/persist/bootstrap";
import type { ImageItem, StickyItem } from "@/model/types";

const note = (id: string, tabId: string, text: string): StickyItem =>
  ({ id, tabId, kind: "sticky", text, x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 });
const texts = (tabId: string) => Object.values(boardStore.getState().items).filter((i) => i.tabId === tabId && i.kind === "sticky").map((i) => (i as StickyItem).text).sort();

describe("version history", () => {
  beforeEach(async () => { await initApp(); });

  it("saves versions as the board changes, skipping ones that look the same", async () => {
    const b = createBoard("History A");
    const t = b.tabOrder[0];
    apply([{ t: "put", item: note("h1", t, "first idea") }]);
    expect(await takeSnapshot(b.id, 1000)).toBe(true);
    expect(await takeSnapshot(b.id, 2000)).toBe(false); // nothing changed
    apply([{ t: "put", item: note("h2", t, "second idea") }]);
    expect(await takeSnapshot(b.id, 3000)).toBe(true);
    const snaps = await listSnapshots(b.id);
    expect(snaps.map((s) => s.at)).toEqual([3000, 1000]);
    expect(snaps[1].items.map((i) => i.id)).toEqual(["h1"]);
  });

  it("restoring brings the board back, and one undo returns to today's version", async () => {
    const b = createBoard("History B");
    const t = b.tabOrder[0];
    apply([{ t: "put", item: note("r1", t, "brass rod") }]);
    await takeSnapshot(b.id, 1000);
    const [then] = await listSnapshots(b.id);
    apply([{ t: "del", id: "r1" }, { t: "put", item: note("r2", t, "steel rod") }]);
    expect(texts(t)).toEqual(["steel rod"]);

    expect(await restoreSnapshot(then.id)).toBe(true);
    expect(texts(t)).toEqual(["brass rod"]);
    // today's version was saved first, so it's in the list too
    expect((await listSnapshots(b.id)).some((s) => s.items.some((i) => (i as StickyItem).text === "steel rod"))).toBe(true);

    undo();
    expect(texts(t)).toEqual(["steel rod"]);
  });

  it("pictures in saved versions are kept by the clean-up", async () => {
    const b = createBoard("History C");
    const t = b.tabOrder[0];
    const img = { id: "p1", tabId: t, kind: "image", blobKey: "pic-in-history", naturalW: 1, naturalH: 1, x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 } as ImageItem;
    apply([{ t: "put", item: img }]);
    await takeSnapshot(b.id, 1000);
    expect(await historyBlobKeys()).toContain("pic-in-history");
  });
});
