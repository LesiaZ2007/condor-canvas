import { describe, expect, it } from "vitest";
import { confirmOrphans, orphanBlobKeys } from "@/persist/gc";
import type { Board, Item } from "@/model/types";

const base = { x: 0, y: 0, w: 1, h: 1, z: 0, rot: 0, updatedAt: 0 };
const boards: Board[] = [{ id: "b", name: "B", themeId: "studio", tabOrder: ["t"], createdAt: 0, updatedAt: 0,
  inbox: [{ id: "e", kind: "image", blobKey: "inbox-pic", at: 0 }] }];
const items: Item[] = [
  { ...base, id: "i", tabId: "t", kind: "image", blobKey: "photo" },
  { ...base, id: "l", tabId: "t", kind: "link", url: "https://e.org", snapshotKey: "snap" },
] as Item[];

describe("cleaning up unused pictures", () => {
  it("finds pictures nothing on any board uses", () => {
    expect(orphanBlobKeys(["photo", "snap", "inbox-pic", "old-1", "old-2"], boards, items)).toEqual(["old-1", "old-2"]);
  });

  it("keeps everything when nothing is unused", () => {
    expect(orphanBlobKeys(["photo", "snap"], boards, items)).toEqual([]);
  });

  it("only removes pictures that were also unused at the previous start-up", () => {
    expect(confirmOrphans(["a", "b"], ["b", "c"])).toEqual({ remove: ["b"], remember: ["c"] });
    expect(confirmOrphans([], ["x"])).toEqual({ remove: [], remember: ["x"] });
  });

  it("with no boards at all, still never deletes more than it was given", () => {
    expect(orphanBlobKeys([], [], [])).toEqual([]);
  });
});
