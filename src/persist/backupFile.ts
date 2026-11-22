"use client";
import type { Item } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore } from "@/store/boardStore";
import { getBlob, loadTabItems, putBlob } from "./db";
import { getDb, initApp, isTabLoaded } from "./bootstrap";
import { blobKeysOf, packBoard, unpackBoard, type BlobData } from "./backup";

const toBase64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",", 2)[1] ?? "");
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});
const fromBase64 = (d: BlobData) => {
  const bin = atob(d.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: d.type });
};

/** Downloads the whole board (every tab, item and picture) as one .condor file. */
export async function downloadBackup(boardId: string): Promise<void> {
  await initApp();
  const s = boardStore.getState();
  const board = s.boards[boardId];
  const db = getDb();
  if (!board) throw new Error("That board isn't here.");
  const tabs = board.tabOrder.map((id) => s.tabs[id]).filter(Boolean);
  const items: Item[] = [];
  for (const t of tabs) {
    if (isTabLoaded(t.id) || !db) items.push(...Object.values(s.items).filter((i) => i.tabId === t.id));
    else items.push(...(await loadTabItems(db, t.id)));
  }
  const blobs: Record<string, BlobData> = {};
  if (db) {
    for (const key of blobKeysOf(board, items)) {
      const b = await getBlob(db, key);
      if (b) blobs[key] = { type: b.type, data: await toBase64(b) };
    }
  }
  const file = new Blob([JSON.stringify(packBoard(board, tabs, items, blobs))], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  const day = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${board.name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "board"}-${day}.condor`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Opens a .condor (or older .puffin) backup as a new board and returns its id. */
export async function restoreBackup(file: File): Promise<string> {
  await initApp();
  let raw: unknown;
  try { raw = JSON.parse(await file.text()); } catch { raw = null; }
  const r = unpackBoard(raw, newId);
  const db = getDb();
  if (db) for (const [key, d] of Object.entries(r.blobs)) await putBlob(db, key, fromBase64(d));
  apply([
    { t: "putBoard", board: r.board },
    ...r.tabs.map((tab) => ({ t: "putTab" as const, tab })),
    ...r.items.map((item) => ({ t: "put" as const, item })),
  ], { undoable: false });
  return r.board.id;
}
