import { describe, expect, it } from "vitest";
import { videoInfo } from "@/items/video";
import { linkItem } from "@/input/paste";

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
  it("video links are placed as wide 16:9 cards", () => {
    const it = linkItem("t", "https://youtu.be/dQw4w9WgXcQ", { x: 0, y: 0 }, 0);
    expect(it.w / (it.h - 44)).toBeCloseTo(16 / 9, 1);
  });
});
