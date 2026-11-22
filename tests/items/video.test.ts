import { describe, expect, it } from "vitest";
import { videoInfo, videoSize, thumbUrl, VIDEO_BAR } from "@/items/video";
import { linkItem } from "@/input/paste";

describe("malformed YouTube links stay ordinary links", () => {
  it("ids must be 11 letters, digits, - or _", () => {
    expect(videoInfo("https://youtu.be/abc")).toBeNull();
    expect(videoInfo("https://www.youtube.com/watch?v=dQw4w9WgXcQ%22onload")).toBeNull();
    expect(videoInfo("https://www.youtube.com/watch?v=" + "x".repeat(40))).toBeNull();
    expect(videoInfo("https://www.youtube.com/shorts/short")).toBeNull();
    expect(videoInfo("https://youtu.be/dQw4w9WgXcQ")).toMatchObject({ id: "dQw4w9WgXcQ" });
    expect(videoInfo("https://www.youtube.com/shorts/aBc-_12345Z")).toMatchObject({ id: "aBc-_12345Z", vertical: true });
  });
});

describe("videoInfo", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?t=42", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ])("recognises YouTube %s", (url, id) => {
    expect(videoInfo(url)).toMatchObject({ provider: "youtube", id });
  });
  it("keeps a YouTube start time", () => {
    expect(videoInfo("https://youtu.be/dQw4w9WgXcQ?t=42")?.start).toBe(42);
  });
  it("recognises Vimeo", () => {
    expect(videoInfo("https://vimeo.com/76979871")).toMatchObject({ provider: "vimeo", id: "76979871" });
  });
  it("ignores other links", () => {
    expect(videoInfo("https://en.wikipedia.org/wiki/Hoopoe")).toBeNull();
  });
  it("Shorts are tall 9:16 cards, other videos 16:9", () => {
    expect(videoInfo("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.vertical).toBe(true);
    const s = videoSize({ provider: "youtube", id: "x", vertical: true }, 240);
    expect((s.h - VIDEO_BAR) / s.w).toBeCloseTo(16 / 9, 1);
    const w = videoSize({ provider: "youtube", id: "x" }, 360);
    expect(w.w / (w.h - VIDEO_BAR)).toBeCloseTo(16 / 9, 1);
  });
  it("uses YouTube's widescreen thumbnail", () => {
    expect(thumbUrl({ provider: "youtube", id: "abc" })).toContain("/hq720.jpg");
  });
  it("video links are placed as wide 16:9 cards", () => {
    const it = linkItem("t", "https://youtu.be/dQw4w9WgXcQ", { x: 0, y: 0 }, 0);
    expect(it.w / (it.h - 44)).toBeCloseTo(16 / 9, 1);
  });
});
