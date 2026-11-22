import { describe, expect, it } from "vitest";
import { parseMeta, frameableFrom, isPublicUrl, oembedFor, withFallbackImage, screenshotUrl, isShotPlaceholder } from "@/server/meta";

const page = `<!doctype html><html><head>
  <title>Cams &amp; followers — Cabaret Mechanics</title>
  <meta property="og:title" content="Cams and followers">
  <meta property="og:site_name" content="Cabaret Mechanics">
  <meta name="description" content="How a cam turns rotation into a lift.">
  <meta property="og:image" content="/img/cam.jpg">
  <link rel="icon" href="/favicon.png">
</head><body></body></html>`;

describe("parseMeta", () => {
  it("reads the page's own title, site, description, image and icon", () => {
    expect(parseMeta(page, "https://cabaret.example/cams/")).toEqual({
      title: "Cams and followers",
      site: "Cabaret Mechanics",
      description: "How a cam turns rotation into a lift.",
      image: "https://cabaret.example/img/cam.jpg",
      icon: "https://cabaret.example/favicon.png",
    });
  });
  it("falls back to <title>, twitter:image and /favicon.ico", () => {
    const html = `<html><head><title>Hoopoe - Wikipedia</title><meta name="twitter:image" content="https://upload.example/h.jpg"></head></html>`;
    expect(parseMeta(html, "https://en.wikipedia.org/wiki/Hoopoe")).toMatchObject({
      title: "Hoopoe - Wikipedia", image: "https://upload.example/h.jpg", icon: "https://en.wikipedia.org/favicon.ico",
    });
  });
  it("decodes entities and trims long text", () => {
    const html = `<title>${"a".repeat(400)} &amp; b</title>`;
    const m = parseMeta(html, "https://x.example/");
    expect(m.title!.length).toBeLessThanOrEqual(200);
  });
});

describe("oembedFor", () => {
  it("uses the official title lookup for YouTube and Vimeo, nothing for other sites", () => {
    expect(oembedFor("https://youtu.be/aqz-KE-bpKQ")).toBe("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://youtu.be/aqz-KE-bpKQ"));
    expect(oembedFor("https://vimeo.com/76979871")).toBe("https://vimeo.com/api/oembed.json?url=" + encodeURIComponent("https://vimeo.com/76979871"));
    expect(oembedFor("https://en.wikipedia.org/wiki/Hoopoe")).toBeNull();
  });
});

describe("picture fallback", () => {
  it("pages without a share picture get a screenshot of the page instead", () => {
    const m = withFallbackImage({ title: "x" } as { title: string; image?: string }, "https://example.org/a?b=1");
    expect(m.image).toBe(screenshotUrl("https://example.org/a?b=1"));
    expect(m.image).toContain("s.wordpress.com/mshots/v1/" + encodeURIComponent("https://example.org/a?b=1"));
  });
  it("keeps the page's own picture when it has one", () => {
    expect(withFallbackImage({ image: "https://e.org/p.jpg" }, "https://e.org").image).toBe("https://e.org/p.jpg");
  });
  it("recognises the screenshot service's 'still generating' placeholder", () => {
    expect(isShotPlaceholder("image/gif", 3000)).toBe(true);
    expect(isShotPlaceholder("image/jpeg", 90000)).toBe(false);
  });
});

describe("frameableFrom", () => {
  it("is false for X-Frame-Options DENY or SAMEORIGIN", () => {
    expect(frameableFrom(new Headers({ "x-frame-options": "DENY" }))).toBe(false);
    expect(frameableFrom(new Headers({ "x-frame-options": "sameorigin" }))).toBe(false);
  });
  it("is false when CSP frame-ancestors doesn't allow everyone", () => {
    expect(frameableFrom(new Headers({ "content-security-policy": "default-src 'self'; frame-ancestors 'self'" }))).toBe(false);
    expect(frameableFrom(new Headers({ "content-security-policy": "frame-ancestors *" }))).toBe(true);
  });
  it("is true with no blocking headers", () => {
    expect(frameableFrom(new Headers({ "content-type": "text/html" }))).toBe(true);
  });
});

describe("isPublicUrl", () => {
  it.each([
    ["https://en.wikipedia.org/wiki/Hoopoe", true],
    ["http://example.com/", true],
    ["ftp://example.com/", false],
    ["http://localhost:3000/", false],
    ["http://127.0.0.1/", false],
    ["http://10.0.0.5/", false],
    ["http://192.168.1.1/", false],
    ["http://172.16.0.1/", false],
    ["http://169.254.169.254/latest/meta-data", false],
    ["http://[::1]/", false],
    ["http://printer.local/", false],
    ["https://fdroid.org/", true],
    ["https://fcbarcelona.com/", true],
    ["http://[fd00::1]/", false],
  ])("%s → %s", (u, ok) => { expect(isPublicUrl(u)).toBe(ok); });
});
