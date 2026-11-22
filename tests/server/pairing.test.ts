// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { createPairing, claimPairing, PAIR_SCHEMA, lockCode, unlockCode } from "@/server/pairing";
import { newPairCode, PAIR_RE, readTypedCode } from "@/sync/protocol";
import type { RunTx } from "@/server/syncDb";

let run: RunTx;
beforeAll(async () => {
  const pg = new PGlite();
  run = (queries) => pg.transaction(async (tx) => {
    const out: Record<string, unknown>[][] = [];
    for (const q of queries) out.push((await tx.query<Record<string, unknown>>(q.text, q.params)).rows);
    return out;
  });
  await run(PAIR_SCHEMA);
}, 60_000);

const LONG = "abcdefghijklmnopqrstuvwxy";

describe("short pairing codes", () => {
  it("are 8 characters with no look-alikes", () => {
    for (let i = 0; i < 50; i++) expect(newPairCode()).toMatch(PAIR_RE);
    expect(newPairCode()).not.toMatch(/[01OIL]/);
  });

  it("typing is forgiving: case, spaces and dashes don't matter", () => {
    expect(readTypedCode("k7mq-4xpa")).toEqual({ kind: "pair", code: "K7MQ4XPA" });
    expect(readTypedCode(" K7MQ 4XPA ")).toEqual({ kind: "pair", code: "K7MQ4XPA" });
    expect(readTypedCode("abcde-fghij-klmno-pqrst-uvwxy")).toEqual({ kind: "long", code: LONG });
    expect(readTypedCode("nope")).toBeNull();
  });

  it("the stored copy is locked with the short code", () => {
    const locked = lockCode(LONG, "K7MQ4XPA");
    expect(locked).not.toContain(LONG);
    expect(unlockCode(locked, "K7MQ4XPA")).toBe(LONG);
    expect(unlockCode(locked, "K7MQ4XPB")).toBeNull();
  });

  it("works once, then is gone", async () => {
    const { pair } = await createPairing(run, LONG, 1_000);
    expect(await claimPairing(run, pair, 2_000)).toBe(LONG);
    expect(await claimPairing(run, pair, 3_000)).toBeNull();
  });

  it("stops working after 10 minutes", async () => {
    const { pair, expiresAt } = await createPairing(run, LONG, 1_000);
    expect(expiresAt).toBe(1_000 + 10 * 60_000);
    expect(await claimPairing(run, pair, expiresAt + 1)).toBeNull();
  });

  it("a wrong code gets nothing", async () => {
    expect(await claimPairing(run, "ZZZZZZZZ", 1)).toBeNull();
  });
});
