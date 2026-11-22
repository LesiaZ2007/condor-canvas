"use client";
import { getBlob, putBlob } from "@/persist/db";
import { getDb } from "@/persist/bootstrap";

const memory = new Map<string, Blob>();
const urls = new Map<string, string>();

export async function putImageBlob(key: string, blob: Blob): Promise<void> {
  memory.set(key, blob);
  const db = getDb();
  if (db) await putBlob(db, key, blob);
}

/** Object URL for a stored image, cached for the session. */
export async function imageUrl(key: string): Promise<string | null> {
  const cached = urls.get(key);
  if (cached) return cached;
  let blob = memory.get(key);
  const db = getDb();
  if (!blob && db) blob = await getBlob(db, key);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urls.set(key, url);
  return url;
}
