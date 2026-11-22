import type { Board, Item } from "@/model/types";
import { blobKeysOf } from "./backup";
import type { DbHandle } from "./db";

/** Stored pictures that no item, link snapshot or inbox entry on any board refers to. */
export function orphanBlobKeys(allKeys: string[], boards: Board[], items: Item[]): string[] {
  const used = new Set(boards.flatMap((b) => blobKeysOf(b, [])));
  for (const k of blobKeysOf({ inbox: [] } as unknown as Board, items)) used.add(k);
  return allKeys.filter((k) => !used.has(k));
}

/**
 * A picture is removed only if it was unused at the previous start-up too, so one that another
 * window has just stored (its card not saved yet) is never caught.
 */
export function confirmOrphans(previous: string[], now: string[]): { remove: string[]; remember: string[] } {
  const before = new Set(previous);
  return { remove: now.filter((k) => before.has(k)), remember: now.filter((k) => !before.has(k)) };
}

const SEEN = "pb-unused-pictures";

/**
 * Runs once at start-up, before anything can be undone, so only pictures whose cards were deleted in
 * an earlier session are removed. Items still waiting to be saved count as in use.
 */
export async function removeUnusedBlobs(db: DbHandle, pending: Item[], alsoUsed: string[] = []): Promise<number> {
  const [keys, boards, items] = await Promise.all([db.getAllKeys("blobs"), db.getAll("boards"), db.getAll("items")]);
  const keep = new Set(alsoUsed);
  const unused = orphanBlobKeys(keys.map(String), boards, [...items, ...pending]).filter((k) => !keep.has(k));
  let previous: string[] = [];
  try { previous = JSON.parse(localStorage.getItem(SEEN) ?? "[]"); } catch { /* none remembered */ }
  const { remove, remember } = confirmOrphans(previous, unused);
  try { localStorage.setItem(SEEN, JSON.stringify(remember)); } catch { /* storage unavailable: nothing is removed next time */ }
  if (!remove.length) return 0;
  const tx = db.transaction("blobs", "readwrite");
  await Promise.all([...remove.map((k) => tx.store.delete(k)), tx.done]);
  return remove.length;
}
