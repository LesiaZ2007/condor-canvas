import { beforeEach, describe, expect, it } from "vitest";
import { applyPrefs, collectPrefs, isLegacyHost, moveKind, moveLink, readSyncHash } from "@/move/move";

const CODE = "abcdefghijklmnopqrstuvwxy";

describe("moving from Puffin Board's address to Condor Canvas", () => {
  beforeEach(() => localStorage.clear());

  it("only the old address offers the move", () => {
    expect(isLegacyHost("puffin-board.vercel.app")).toBe(true);
    expect(isLegacyHost("condor-canvas.vercel.app")).toBe(false);
  });

  it("the Puffin Board address is renamed, the earlier Condor address only offers the new one", () => {
    expect(moveKind("puffin-board.vercel.app")).toBe("rename");
    expect(moveKind("condor-canvas.vercel.app")).toBe("address");
    expect(moveKind("condor.lastivka.dev")).toBeNull();
  });

  it("the link carries the sync code and this device's settings, and the new address reads them back", () => {
    localStorage.setItem("cc-finger-draw", "off");
    localStorage.setItem("cc-pen-seen", "1");
    localStorage.setItem("cc-sync", '{"code":"secret"}'); // not a setting to copy: sync is joined from the code
    const link = moveLink(CODE, collectPrefs(), "https://condor.lastivka.dev");
    expect(link.startsWith("https://condor.lastivka.dev/sync#abcdefghijklmnopqrstuvwxy&p=")).toBe(true);
    const read = readSyncHash(new URL(link).hash);
    expect(read).toEqual({ code: CODE, prefs: { "cc-finger-draw": "off", "cc-pen-seen": "1" } });
  });

  it("a plain sync link still works", () => {
    expect(readSyncHash(`#${CODE}`)).toEqual({ code: CODE, prefs: {} });
    expect(readSyncHash("#ABCDE-FGHIJ-KLMNO-PQRST-UVWXY")).toEqual({ code: CODE, prefs: {} });
  });

  it("settings only fill in what the new address doesn't have, and only known ones", () => {
    localStorage.setItem("cc-finger-draw", "on");
    applyPrefs({ "cc-finger-draw": "off", "cc-reader-w": "640", "cc-sync": "{}", "evil": "x" });
    expect(localStorage.getItem("cc-finger-draw")).toBe("on");
    expect(localStorage.getItem("cc-reader-w")).toBe("640");
    expect(localStorage.getItem("cc-sync")).toBeNull();
    expect(localStorage.getItem("evil")).toBeNull();
  });

  it("a damaged settings part is ignored, the code still joins", () => {
    expect(readSyncHash(`#${CODE}&p=%7Bnot-json`)).toEqual({ code: CODE, prefs: {} });
  });
});
