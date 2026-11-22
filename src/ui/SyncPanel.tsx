"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { disableSync, enableSync, listSyncDevices, removeSyncDevice, syncNow, syncStore, type SyncStatus } from "@/sync/engine";
import { timeAgo } from "./format";
import { formatCode, formatPair, newSyncCode, readTypedCode } from "@/sync/protocol";
import { arrivalStore, ARRIVAL_MS } from "@/sync/arrivals";

const ago = (t: number | null) => {
  if (!t) return "";
  const s = Math.round((Date.now() - t) / 1000);
  return s < 45 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : "a while ago";
};

export function statusText(status: SyncStatus, lastAt: number | null, message?: string): string {
  switch (status) {
    case "syncing": return "Syncing…";
    case "ok": return `Synced ${ago(lastAt)}`;
    case "offline": return "Offline. Changes will sync when you’re back online.";
    case "notReady": return "Sync isn’t switched on at the server yet. Your changes are kept and will go up once it is.";
    case "error": return message ? `Sync stopped: ${message}` : "Sync stopped. Retrying soon.";
    default: return "";
  }
}

/** Shown on a board only when sync needs attention, next to the save notice. */
export function SyncNotice({ boardId }: { boardId?: string }) {
  const { status } = useStore(syncStore);
  const arrivedAt = useStore(arrivalStore, (s) => (boardId ? s.boards[boardId] : undefined));
  const [, tick] = useState(0);
  useEffect(() => {
    if (arrivedAt === undefined) return;
    const left = arrivedAt + ARRIVAL_MS - Date.now();
    if (left <= 0) return;
    const t = setTimeout(() => tick((n) => n + 1), left);
    return () => clearTimeout(t);
  }, [arrivedAt]);
  if (arrivedAt !== undefined && Date.now() - arrivedAt < ARRIVAL_MS && status === "ok") {
    return <span className="cc-savenotice cc-savenotice--arrived" role="status">Updated from your other device</span>;
  }
  if (status !== "offline" && status !== "error" && status !== "notReady") return null;
  return <span className="cc-savenotice" role="status">{status === "offline" ? "Offline: will sync later" : "Sync paused"}</span>;
}

type Device = Awaited<ReturnType<typeof listSyncDevices>>[number];

/** Every device on this sync, with when it last synced; others can be signed out. */
function SyncDevices() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () => listSyncDevices().then((d) => { setDevices(d); setMsg(null); })
    .catch(() => setMsg(navigator.onLine ? "Couldn’t load the device list." : "You’re offline. Connect to see your devices."));
  // again after each sync: a device that just joined is listed once its first sync lands
  const lastAt = useStore(syncStore, (s) => s.lastAt);
  useEffect(() => { void load(); }, [lastAt]);
  const remove = async (d: Device) => {
    setBusy(d.id);
    try { await removeSyncDevice(d.id); await load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Couldn’t remove that device."); }
    finally { setBusy(null); }
  };
  return (
    <>
      <span className="cc-section__title">Devices on this sync</span>
      {devices && (
        <ul className="cc-sync__devices">
          {devices.map((d) => (
            <li key={d.id}>
              <span className="cc-sync__device">{d.name}</span>
              <span className="cc-sync__seen">{d.current ? "This device" : `Synced ${timeAgo(d.seen)}`}</span>
              {!d.current && <button disabled={busy === d.id} onClick={() => void remove(d)} aria-label={`Remove ${d.name}`}>{busy === d.id ? "Removing…" : "Remove"}</button>}
            </li>
          ))}
        </ul>
      )}
      {msg ? <p className="cc-sync__error" role="alert">{msg}</p>
        : devices && devices.length > 1 && <p className="cc-export__msg">Removing a device turns sync off on it the next time it connects. Its boards stay on it.</p>}
    </>
  );
}

/** Home page: turn sync on, pair another device, or turn it off. */
export function SyncButton() {
  const { status, code, lastAt, message } = useStore(syncStore);
  const [open, setOpen] = useState(false);
  const [entry, setEntry] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) { setOpen(false); setConfirmOff(false); } };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);

  const typed = readTypedCode(entry);
  const [joining, setJoining] = useState(false);
  const [joinMsg, setJoinMsg] = useState<string | null>(null);
  const [pair, setPair] = useState<{ pair: string; expiresAt: number } | null>(null);
  const [making, setMaking] = useState(false);
  const [pairMsg, setPairMsg] = useState<string | null>(null);
  const [showFull, setShowFull] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!pair) return; const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, [pair]);
  const left = pair ? Math.round((pair.expiresAt - now) / 1000) : 0;
  const join = async () => {
    if (!typed) return;
    setJoining(true); setJoinMsg(null);
    try {
      let full = typed.code;
      if (typed.kind === "pair") {
        const r = await fetch("/api/sync/pair", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "claim", pair: typed.code }) });
        const j = (await r.json().catch(() => ({}))) as { code?: string; error?: string };
        if (!r.ok || !j.code) throw new Error(j.error ?? "Couldn’t use that code.");
        full = j.code;
      }
      await enableSync(full);
      setEntry("");
    } catch (e) { setJoinMsg(e instanceof Error ? e.message : "Couldn’t join."); }
    finally { setJoining(false); }
  };
  const makePair = async () => {
    if (!code) return;
    setMaking(true); setPairMsg(null);
    try {
      const r = await fetch("/api/sync/pair", { method: "POST", headers: { "content-type": "application/json", "x-sync-code": code }, body: JSON.stringify({ action: "create" }) });
      const j = (await r.json().catch(() => ({}))) as { pair?: string; expiresAt?: number; error?: string };
      if (!r.ok || !j.pair || !j.expiresAt) throw new Error(j.error ?? "Couldn’t make a code.");
      setPair({ pair: j.pair, expiresAt: j.expiresAt }); setNow(Date.now());
    } catch (e) { setPairMsg(navigator.onLine ? (e instanceof Error ? e.message : "Couldn’t make a code.") : "You’re offline. Connect to make a code."); }
    finally { setMaking(false); }
  };
  const link = code ? `${location.origin}/sync#${code}` : "";
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 1800); } catch { setCopied(null); }
  };

  return (
    <div className="cc-display cc-sync" ref={ref}>
      <button className="cc-display__btn" aria-label="Sync" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 8.5a5.6 5.6 0 0 1 10-2.5M15.5 11.5a5.6 5.6 0 0 1-10 2.5" /><path d="M14.8 3v3.2h-3.2M5.2 17v-3.2h3.2" />
        </svg>
        <span>{code ? (status === "ok" || status === "syncing" ? "Synced" : "Sync") : "Sync"}</span>
        {code && <span className={`cc-sync__dot cc-sync__dot--${status}`} aria-hidden="true" />}
      </button>
      {open && (
        <div className="cc-display__panel cc-sync__panel" role="dialog" aria-label="Sync">
          {!code ? (
            <>
              {message && status === "off" && <p className="cc-sync__error" role="alert">{message}</p>}
              <p className="cc-sync__lead">Keep your boards the same on your tablet and laptop.</p>
              <button className="cc-inbox__all" onClick={() => void enableSync(newSyncCode())}>Turn on sync</button>
              <span className="cc-section__title">Already syncing on another device?</span>
              <form className="cc-sync__join" onSubmit={(e) => { e.preventDefault(); void join(); }}>
                <input value={entry} onChange={(e) => { setEntry(e.target.value); setJoinMsg(null); }} placeholder="e.g. K7MQ-4XPA" aria-label="Code from your other device"
                  autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} />
                <button type="submit" disabled={!typed || joining}>{joining ? "Joining…" : "Join"}</button>
              </form>
              {joinMsg ? <p className="cc-sync__error" role="alert">{joinMsg}</p>
                : <p className="cc-export__msg">On your other device: Sync → Show a short code. Or open its sync link here.</p>}
            </>
          ) : (
            <>
              <p className="cc-sync__status" role="status">{statusText(status, lastAt, message)}</p>
              <span className="cc-section__title">Add another device</span>
              {pair && left > 0 ? (
                <>
                  <code className="cc-sync__pair" aria-label="Short code">{formatPair(pair.pair)}</code>
                  <p className="cc-export__msg">Type this into Sync on your other device. Works once, for {Math.ceil(left / 60)} more min.</p>
                </>
              ) : (
                <button className="cc-inbox__all" disabled={making} onClick={() => void makePair()}>{making ? "Making a code…" : "Show a short code"}</button>
              )}
              {pairMsg && <p className="cc-sync__error" role="alert">{pairMsg}</p>}
              <div className="cc-sync__row">
                <button onClick={() => void copy("link", link)}>{copied === "link" ? "Link copied" : "Copy link"}</button>
                <button onClick={() => setShowFull((v) => !v)}>{showFull ? "Hide full code" : "Show full code"}</button>
                <button onClick={() => void syncNow()}>Sync now</button>
              </div>
              {showFull && <code className="cc-sync__code">{formatCode(code)}</code>}
              <SyncDevices />
              <p className="cc-export__msg">Anyone with the full code or link can see and change your boards. Keep them private.</p>
              {!confirmOff ? (
                <button className="cc-sync__off" onClick={() => setConfirmOff(true)}>Turn off sync on this device</button>
              ) : (
                <div className="cc-sync__row">
                  <button className="cc-sync__off" onClick={() => { disableSync(); setConfirmOff(false); }}>Turn off</button>
                  <button onClick={() => setConfirmOff(false)}>Keep syncing</button>
                </div>
              )}
              {confirmOff && <p className="cc-export__msg">Your boards stay on this device; they just stop updating from the others.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
