import { beforeEach, describe, expect, it } from "vitest";
import { deleteDB, openDB } from "idb";
import { migrateDatabases, migrateLocalKeys } from "@/persist/rename";

// Puffin Board became Condor Canvas: what this browser saved under the old names carries over.
async function oldPuffinData() {
  const db = await openDB("puffin-board", 1, { upgrade(d) {
    d.createObjectStore("boards", { keyPath: "id" }); d.createObjectStore("tabs", { keyPath: "id" });
    d.createObjectStore("items", { keyPath: "id" }).createIndex("byTab", "tabId"); d.createObjectStore("blobs");
  } });
  await db.put("boards", { id: "b1", name: "Hoopoe", tabOrder: ["t1"] });
  await db.put("tabs", { id: "t1", boardId: "b1", name: "Main" });
  await db.put("items", { id: "i1", tabId: "t1", kind: "sticky", text: "brass rod" });
  await db.put("items", { id: "i2", tabId: "t1", kind: "sticky", text: "old words" });
  await db.put("blobs", new Blob(["pic"], { type: "image/webp" }), "k1");
  db.close();
  const h = await openDB("puffin-history", 1, { upgrade(d) { d.createObjectStore("snapshots", { keyPath: "id" }).createIndex("byBoard", "boardId"); } });
  await h.put("snapshots", { id: "s1", boardId: "b1", at: 5 });
  h.close();
}

describe("moving saved data to the new names", () => {
  beforeEach(async () => {
    localStorage.clear();
    for (const d of await indexedDB.databases()) if (d.name) await deleteDB(d.name);
  });

  it("settings saved under pb- are copied to cc-, once, without overwriting newer ones", () => {
    localStorage.setItem("pb-sync", '{"code":"abc"}');
    localStorage.setItem("pb-finger-draw", "off");
    localStorage.setItem("cc-finger-draw", "on"); // already set under the new name: kept
    localStorage.setItem("other", "x");
    migrateLocalKeys();
    expect(localStorage.getItem("cc-sync")).toBe('{"code":"abc"}');
    expect(localStorage.getItem("cc-finger-draw")).toBe("on");
    expect(localStorage.getItem("pb-sync")).toBe('{"code":"abc"}'); // the old copy stays as a backup
    localStorage.setItem("pb-sync", '{"code":"changed later"}');
    migrateLocalKeys(); // only once
    expect(localStorage.getItem("cc-sync")).toBe('{"code":"abc"}');
  });

  it("boards, pictures and saved versions are copied to the new databases", async () => {
    await oldPuffinData();
    // something already saved under the new name (e.g. a share that arrived first) isn't overwritten
    const pre = await openDB("condor-canvas", 1, { upgrade(d) {
      d.createObjectStore("boards", { keyPath: "id" }); d.createObjectStore("tabs", { keyPath: "id" });
      d.createObjectStore("items", { keyPath: "id" }).createIndex("byTab", "tabId"); d.createObjectStore("blobs");
    } });
    await pre.put("items", { id: "i2", tabId: "t1", kind: "sticky", text: "newer words" });
    pre.close();

    await migrateDatabases();
    const db = await openDB("condor-canvas");
    const [board, i1, i2, onTab, pic] = await Promise.all([db.get("boards", "b1"), db.get("items", "i1"), db.get("items", "i2"),
      db.getAllFromIndex("items", "byTab", "t1"), db.getKey("blobs", "k1")]);
    db.close();
    expect(board?.name).toBe("Hoopoe");
    expect(i1?.text).toBe("brass rod");
    expect(i2?.text).toBe("newer words");
    expect(onTab).toHaveLength(2);
    expect(pic).toBe("k1"); // (the test database can't hold real Blobs; browsers keep them as they are)
    const h = await openDB("condor-history");
    expect(await h.get("snapshots", "s1")).toMatchObject({ boardId: "b1" });
    h.close();
  });

  it("a browser that never had the old app gets nothing, and no leftover empty old databases", async () => {
    await migrateDatabases();
    const names = (await indexedDB.databases()).map((d) => d.name);
    expect(names).not.toContain("puffin-board");
    expect(names).not.toContain("puffin-history");
  });
});
