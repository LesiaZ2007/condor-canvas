import { describe, expect, it } from "vitest";
import { addMoment, formatTime, parseTime, removeMoment, videoCardHeight, MOMENT_ROW } from "@/items/moments";
import { embedUrl } from "@/items/video";
import type { LinkItem } from "@/model/types";

const vid = (over: Partial<LinkItem> = {}): LinkItem =>
  ({ id: "v", tabId: "t", kind: "link", url: "https://youtu.be/dQw4w9WgXcQ", x: 0, y: 0, w: 360, h: 247, z: 0, rot: 0, updatedAt: 0, ...over });

describe("video moments", () => {
  it("formats and reads times like 1:32 and 1:02:05", () => {
    expect(formatTime(92)).toBe("1:32");
    expect(formatTime(3725)).toBe("1:02:05");
    expect(parseTime("1:32")).toBe(92);
    expect(parseTime("1:02:05")).toBe(3725);
    expect(parseTime("95")).toBe(95);
    expect(parseTime("abc")).toBeNull();
  });

  it("keeps moments in time order and grows the card by one row each", () => {
    let v = addMoment(vid(), 120, "crest lifts");
    v = addMoment(v, 30, "cam starts");
    expect(v.moments!.map((m) => m.t)).toEqual([30, 120]);
    expect(videoCardHeight(v)).toBe(videoCardHeight(vid()) + 2 * MOMENT_ROW + 8);
  });

  it("removes a moment", () => {
    const v = addMoment(vid(), 30, "x");
    expect(removeMoment(v, v.moments![0].id).moments).toEqual([]);
  });

  it("embeds can be controlled from the card (to read the time and jump)", () => {
    expect(embedUrl({ provider: "youtube", id: "abc" })).toContain("enablejsapi=1");
    expect(embedUrl({ provider: "youtube", id: "abc", start: 92 })).toContain("start=92");
  });
});
