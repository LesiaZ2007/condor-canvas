import { describe, expect, it } from "vitest";
import { applyPreview, needsPreview, LINK_W, SNAP_H, TEXT_H } from "@/items/linkPreview";
import type { LinkItem } from "@/model/types";

const link = (over: Partial<LinkItem> = {}): LinkItem =>
  ({ id: "l", tabId: "t", kind: "link", url: "https://cabaret.example/cams", x: 0, y: 0, w: 300, h: 92, z: 0, rot: 0, updatedAt: 0, ...over });

describe("link previews", () => {
  it("fills in the page's title, site and description", () => {
    const it = applyPreview(link(), { title: "Cams and followers", site: "Cabaret Mechanics", description: "How a cam lifts.", frameable: false }, null);
    expect(it).toMatchObject({ title: "Cams and followers", site: "Cabaret Mechanics", description: "How a cam lifts.", frameable: false });
    expect(it.fetchedAt).toBeGreaterThan(0);
    expect(it.h).toBe(TEXT_H);
  });

  it("with a snapshot the card grows to show the picture on top", () => {
    const it = applyPreview(link(), { title: "x" }, "snap-key");
    expect(it.snapshotKey).toBe("snap-key");
    expect(it.w).toBe(LINK_W);
    expect(it.h).toBe(SNAP_H + TEXT_H);
  });

  it("never overwrites the label you gave a link", () => {
    expect(applyPreview(link({ label: "My cam notes" }), { title: "Cams" }, null).label).toBe("My cam notes");
  });

  it("video links get their real title but keep their video shape and no extra picture", () => {
    const v = link({ url: "https://youtu.be/dQw4w9WgXcQ", w: 360, h: 247 });
    const out = applyPreview(v, { title: "Big Buck Bunny", image: "https://i.ytimg.com/x.jpg" }, "snap");
    expect(out.title).toBe("Big Buck Bunny");
    expect(out.snapshotKey).toBeUndefined();
    expect(out.h).toBe(247);
  });

  it("only links without details still need a preview", () => {
    expect(needsPreview(link())).toBe(true);
    expect(needsPreview(link({ fetchedAt: 5 }))).toBe(false);
    expect(needsPreview(link({ url: "https://youtu.be/dQw4w9WgXcQ" }))).toBe(true);
    expect(needsPreview(link({ previewTries: 3 }))).toBe(false);
  });
});
