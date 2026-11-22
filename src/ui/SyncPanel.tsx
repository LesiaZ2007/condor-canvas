"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { disableSync, enableSync, syncNow, syncStore, type SyncStatus } from "@/sync/engine";
import { CODE_RE, formatCode, newSyncCode, normalizeCode } from "@/sync/protocol";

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
export function SyncNotice() {
  const { status } = useStore(syncStore);
  if (status !== "offline" && status !== "error" && status !== "notReady") return null;
  return <span className="pb-savenotice" role="status">{status === "offline" ? "Offline: will sync later" : "Sync paused"}</span>;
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

  const typed = normalizeCode(entry);
  const link = code ? `${location.origin}/sync#${code}` : "";
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 1800); } catch { setCopied(null); }
  };

  return (
    <div className="pb-display pb-sync" ref={ref}>
      <button className="pb-display__btn" aria-label="Sync" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 8.5a5.6 5.6 0 0 1 10-2.5M15.5 11.5a5.6 5.6 0 0 1-10 2.5" /><path d="M14.8 3v3.2h-3.2M5.2 17v-3.2h3.2" />
        </svg>
        <span>{code ? (status === "ok" || status === "syncing" ? "Synced" : "Sync") : "Sync"}</span>
        {code && <span className={`pb-sync__dot pb-sync__dot--${status}`} aria-hidden="true" />}
      </button>
      {open && (
        <div className="pb-display__panel pb-sync__panel" role="dialog" aria-label="Sync">
          {!code ? (
            <>
              <p className="pb-sync__lead">Keep your boards the same on your tablet and laptop.</p>
              <button className="pb-inbox__all" onClick={() => void enableSync(newSyncCode())}>Turn on sync</button>
              <span className="pb-section__title">Already syncing on another device?</span>
              <form className="pb-sync__join" onSubmit={(e) => { e.preventDefault(); if (CODE_RE.test(typed)) void enableSync(typed); }}>
                <input value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="Sync code" aria-label="Sync code from your other device"
                  autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                <button type="submit" disabled={!CODE_RE.test(typed)}>Join</button>
              </form>
              <p className="pb-export__msg">Or open the sync link from your other device on this one.</p>
            </>
          ) : (
            <>
              <p className="pb-sync__status" role="status">{statusText(status, lastAt, message)}</p>
              <span className="pb-section__title">Add another device</span>
              <p className="pb-export__msg">Open this link on it, or type the code into its Sync menu.</p>
              <code className="pb-sync__code">{formatCode(code)}</code>
              <div className="pb-sync__row">
                <button onClick={() => void copy("link", link)}>{copied === "link" ? "Link copied" : "Copy link"}</button>
                <button onClick={() => void copy("code", formatCode(code))}>{copied === "code" ? "Code copied" : "Copy code"}</button>
                <button onClick={() => void syncNow()}>Sync now</button>
              </div>
              <p className="pb-export__msg">Anyone with this code can see and change your boards. Keep it private.</p>
              {!confirmOff ? (
                <button className="pb-sync__off" onClick={() => setConfirmOff(true)}>Turn off sync on this device</button>
              ) : (
                <div className="pb-sync__row">
                  <button className="pb-sync__off" onClick={() => { disableSync(); setConfirmOff(false); }}>Turn off</button>
                  <button onClick={() => setConfirmOff(false)}>Keep syncing</button>
                </div>
              )}
              {confirmOff && <p className="pb-export__msg">Your boards stay on this device; they just stop updating from the others.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
