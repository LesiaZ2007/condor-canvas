"use client";
import { useEffect, useState } from "react";
import { initApp } from "@/persist/bootstrap";
import { enableSync, syncNow, syncStore, waitingChanges } from "@/sync/engine";
import { newSyncCode } from "@/sync/protocol";
import { collectPrefs, isLegacyHost, moveLink, NEW_ORIGIN } from "@/move/move";

/** Sends everything on this device through sync, then gives the link that brings it to the new address. */
async function sendEverything(): Promise<string> {
  await initApp();
  if (!syncStore.getState().code) await enableSync(newSyncCode());
  for (let i = 0; i < 10; i++) {
    await syncNow();
    const s = syncStore.getState();
    if (s.status === "offline") throw new Error("You’re offline. Connect to the internet to move your boards.");
    if (s.status !== "ok") throw new Error(s.message ?? "Couldn’t send everything. Try again.");
    if (!waitingChanges()) return moveLink(s.code!, collectPrefs());
  }
  throw new Error("Still sending your boards. Try again in a moment.");
}

/** Shown only on the old Puffin Board address: the app has a new name and address. */
export function MoveCard() {
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => setLegacy(isLegacyHost(location.hostname)), []);
  if (!legacy) return null;
  const host = new URL(NEW_ORIGIN).host;
  const go = async () => {
    setBusy(true); setMsg(null);
    try { location.href = await sendEverything(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Couldn’t move your boards. Try again."); setBusy(false); }
  };
  return (
    <section className="cc-move" aria-labelledby="cc-move-title">
      <h2 id="cc-move-title">Puffin Board is now Condor Canvas</h2>
      <p>It lives at <strong>{host}</strong>. Bring your boards, pictures and settings there in one step: they go through sync, so the new address has everything.</p>
      <button className="cc-move__go" disabled={busy} onClick={() => void go()}>{busy ? "Sending your boards…" : "Move to Condor Canvas"}</button>
      {msg && <p className="cc-sync__error" role="alert">{msg}</p>}
      <p className="cc-move__small">Your boards stay here too, as a backup. If you installed the app on this device, install it again from the new address.</p>
    </section>
  );
}
