"use client";
import "@/persist/rename";
import { createStore } from "zustand/vanilla";
import type { Board, Item } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, applyRemote, boardStore, subscribeOps } from "@/store/boardStore";
import { getDb, initApp } from "@/persist/bootstrap";
import { getBlob } from "@/persist/db";
import { putImageBlob } from "@/items/blobs";
import { blobKeysOf } from "@/persist/backup";
import { markArrivals } from "./arrivals";
import { deviceName, newDeviceId } from "./device";
import { changedKeys, keyOf, recordFor, remoteOps, resolveRejected, type Lookup } from "./core";
import { MAX_CHANGES, type ServerRecord, type SyncRecord, type SyncResponse } from "./protocol";

export type SyncStatus = "off" | "syncing" | "ok" | "offline" | "notReady" | "error";
export const syncStore = createStore<{ status: SyncStatus; code: string | null; lastAt: number | null; message?: string }>(() => ({ status: "off", code: null, lastAt: null }));

const SETTINGS = "cc-sync", OUTBOX = "cc-sync-outbox", UPLOADED = "cc-sync-up";
/** device: this device's id on the sync (new each time it joins) */
type Settings = { code: string; cursor: number; device?: string };
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full: retried next time */ } };

let settings: Settings | null = null;
let outbox: Record<string, number> = {};
let uploaded = new Set<string>();
const tabSeen = new Map<string, string>();
let applyingRemote = false;
let unsubscribe: (() => void) | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let running: Promise<void> | null = null;
let again = false;

const PUSH_DELAY = 2000, POLL_MS = 60_000;

const lookup: Lookup = async (kind, id) => {
  const s = boardStore.getState();
  if (kind === "board") return s.boards[id];
  if (kind === "tab") return s.tabs[id];
  if (s.items[id]) return s.items[id];
  const db = getDb();
  return db ? ((await db.get("items", id)) as Item | undefined) : undefined;
};

function queue(entries: { key: string; at: number }[]) {
  if (!entries.length) return;
  for (const e of entries) outbox[e.key] = Math.max(outbox[e.key] ?? 0, e.at);
  write(OUTBOX, outbox);
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void syncNow(), PUSH_DELAY);
}

const thisDevice = () => settings?.device
  ? { id: settings.device, name: deviceName(navigator.userAgent, navigator.maxTouchPoints ?? 0) }
  : undefined;

async function post(code: string, since: number, changes: SyncRecord[]): Promise<SyncResponse> {
  const r = await fetch("/api/sync", { method: "POST", headers: { "content-type": "application/json", "x-sync-code": code }, body: JSON.stringify({ since, changes, device: thisDevice() }) });
  if (!r.ok) {
    const msg = ((await r.json().catch(() => ({}))) as { error?: string }).error;
    throw Object.assign(new Error(msg ?? "Sync failed."), { status: r.status });
  }
  return r.json();
}

/** Pictures the records need on the server, sent once each. */
async function uploadPictures(code: string, records: SyncRecord[]) {
  const db = getDb();
  if (!db) return;
  for (const r of records) {
    if (r.deleted) continue;
    const keys = r.kind === "item" ? blobKeysOf({ inbox: [] } as unknown as Board, [r.data as Item]) : r.kind === "board" ? blobKeysOf(r.data as Board, []) : [];
    for (const key of keys) {
      if (uploaded.has(key)) continue;
      const blob = await getBlob(db, key);
      if (!blob) continue;
      const res = await fetch(`/api/sync/blob?key=${encodeURIComponent(key)}`, { method: "PUT", headers: { "x-sync-code": code, "content-type": blob.type || "image/webp" }, body: blob });
      if (res.ok || res.status === 413 || res.status === 415) { uploaded.add(key); write(UPLOADED, [...uploaded]); }
    }
  }
}

/** Pictures arriving records refer to that this device doesn't have yet. */
async function downloadPictures(code: string, records: ServerRecord[]) {
  const db = getDb();
  if (!db) return;
  for (const r of records) {
    if (r.deleted) continue;
    const keys = r.kind === "item" ? blobKeysOf({ inbox: [] } as unknown as Board, [r.data as Item]) : r.kind === "board" ? blobKeysOf(r.data as Board, []) : [];
    for (const key of keys) {
      if (await getBlob(db, key)) continue;
      const res = await fetch(`/api/sync/blob?key=${encodeURIComponent(key)}`, { headers: { "x-sync-code": code } }).catch(() => null);
      if (res?.ok) { await putImageBlob(key, await res.blob()); uploaded.add(key); }
    }
  }
  write(UPLOADED, [...uploaded]);
}

async function round(): Promise<boolean> {
  if (!settings) return false;
  const code = settings.code;
  const batch = Object.entries(outbox).slice(0, MAX_CHANGES);
  const records = await Promise.all(batch.map(([key, at]) => recordFor(key, at, lookup)));
  await uploadPictures(code, records);
  const res = await post(code, settings.cursor, records);
  for (const [key, at] of batch) if (outbox[key] === at) delete outbox[key];
  write(OUTBOX, outbox);
  await downloadPictures(code, [...res.rejected, ...res.changes]);
  const s = boardStore.getState();
  const dirty = new Set(Object.keys(outbox));
  const fixes = resolveRejected(res.rejected, s, newId, Date.now());
  const copies = fixes.filter((o) => o.t === "put" && !res.rejected.some((r) => r.id === o.item.id));
  const theirs = fixes.filter((o) => !copies.includes(o));
  const incoming = [...theirs, ...remoteOps(res.changes, boardStore.getState(), dirty)];
  applyingRemote = true;
  try { applyRemote(incoming); } finally { applyingRemote = false; }
  // mark what came from the other device (not the first full download when joining)
  if (settings.cursor) markArrivals(incoming, boardStore.getState().tabs, Date.now());
  if (copies.length) apply(copies, { undoable: false }); // kept words go back up as new notes
  for (const t of Object.values(boardStore.getState().tabs)) tabSeen.set(t.id, `${t.boardId}\u0000${t.name}`);
  settings = { ...settings, cursor: res.cursor };
  write(SETTINGS, settings);
  return res.more || Object.keys(outbox).length > 0;
}

/** How many changes on this device haven't reached the sync server yet. */
export const waitingChanges = () => Object.keys(outbox).length;

/** Sends waiting changes and fetches new ones; safe to call any time. */
export function syncNow(): Promise<void> {
  if (!settings) return Promise.resolve();
  if (running) { again = true; return running; }
  syncStore.setState({ status: "syncing" });
  running = (async () => {
    try {
      do {
        again = false;
        for (let i = 0; i < 20 && (await round()); i++) { /* keep going while there's more */ }
      } while (again);
      syncStore.setState({ status: "ok", lastAt: Date.now(), message: undefined });
    } catch (e) {
      const status = (e as { status?: number }).status;
      // removed from the sync on another device: stop here (everything stays on this device)
      if (status === 410) { disableSync({ tellServer: false }); syncStore.setState({ message: (e as Error).message }); return; }
      syncStore.setState(
        status === 503 ? { status: "notReady", message: (e as Error).message }
          : status === undefined && !navigator.onLine ? { status: "offline" }
          : status === undefined ? { status: "offline" }
          : { status: "error", message: (e as Error).message },
      );
    } finally {
      running = null;
      again = false;
    }
  })();
  return running;
}

const onVisible = () => { if (document.visibilityState === "visible") void syncNow(); };

function begin() {
  if (!settings) return;
  outbox = read(OUTBOX, {});
  uploaded = new Set(read<string[]>(UPLOADED, []));
  for (const t of Object.values(boardStore.getState().tabs)) tabSeen.set(t.id, `${t.boardId}\u0000${t.name}`);
  unsubscribe?.();
  unsubscribe = subscribeOps((ops) => { if (!applyingRemote) queue(changedKeys(ops, Date.now(), tabSeen)); });
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => { if (document.visibilityState === "visible") void syncNow(); }, POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onVisible);
  window.addEventListener("focus", onVisible);
  syncStore.setState({ code: settings.code });
  void syncNow();
}

/** Called once at start-up: resumes syncing if this device has a sync code. */
export async function startSync(): Promise<void> {
  if (settings || typeof window === "undefined") return;
  const saved = read<Settings | null>(SETTINGS, null);
  if (!saved?.code) return;
  await initApp();
  settings = saved.device ? saved : { ...saved, device: newDeviceId() };
  write(SETTINGS, settings);
  begin();
}

/** Turns sync on with a code (new or from another device) and sends everything on this device. */
export async function enableSync(code: string): Promise<void> {
  await initApp();
  settings = { code, cursor: 0, device: newDeviceId() };
  write(SETTINGS, settings);
  const s = boardStore.getState();
  const db = getDb();
  const items = new Map<string, Item>(db ? ((await db.getAll("items")) as Item[]).map((i) => [i.id, i]) : []);
  for (const i of Object.values(s.items)) items.set(i.id, i);
  const now = Date.now();
  queue([
    ...Object.values(s.boards).map((b) => ({ key: keyOf("board", b.id), at: b.updatedAt || now })),
    ...Object.values(s.tabs).map((t) => ({ key: keyOf("tab", t.id), at: now })),
    ...[...items.values()].map((i) => ({ key: keyOf("item", i.id), at: i.updatedAt || now })),
  ]);
  begin();
}

/** The devices on this sync, most recently synced first; `current` marks this one. */
export async function listSyncDevices(): Promise<{ id: string; name: string; seen: number; current: boolean }[]> {
  if (!settings) return [];
  const r = await fetch("/api/sync/devices", { headers: { "x-sync-code": settings.code }, cache: "no-store" });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't reach sync.");
  const { devices } = (await r.json()) as { devices: { id: string; name: string; seen: number }[] };
  return devices.map((d) => ({ ...d, current: d.id === settings?.device }));
}

/** Signs another device out of this sync: it turns sync off the next time it connects. */
export async function removeSyncDevice(id: string): Promise<void> {
  if (!settings) return;
  const r = await fetch("/api/sync/devices", { method: "POST", headers: { "content-type": "application/json", "x-sync-code": settings.code }, body: JSON.stringify({ action: "remove", device: id }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't remove that device.");
}

/** Stops syncing on this device; everything stays here. Unless told not to, takes it off the sync's device list. */
export function disableSync({ tellServer = true }: { tellServer?: boolean } = {}): void {
  if (tellServer && settings?.device && typeof fetch === "function") {
    void fetch("/api/sync/devices", { method: "POST", headers: { "content-type": "application/json", "x-sync-code": settings.code }, body: JSON.stringify({ action: "remove", device: settings.device }) }).catch(() => {});
  }
  unsubscribe?.(); unsubscribe = null;
  if (pollTimer) clearInterval(pollTimer);
  if (pushTimer) clearTimeout(pushTimer);
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("online", onVisible);
  window.removeEventListener("focus", onVisible);
  settings = null; outbox = {};
  for (const k of [SETTINGS, OUTBOX, UPLOADED]) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
  syncStore.setState({ status: "off", code: null, lastAt: null, message: undefined });
}
