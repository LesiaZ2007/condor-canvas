"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apply, boardStore, createBoard } from "@/store/boardStore";
import { initApp } from "@/persist/bootstrap";
import { migrateDatabases } from "@/persist/rename";
import { addToInbox, entriesFromShare, LAST_BOARD_KEY, type Shared } from "@/items/inbox";
import { ThemeProvider } from "@/theme/ThemeProvider";

/** Shares saved by the service worker (Android share sheet with files). */
async function takePending(): Promise<Shared[]> {
  await migrateDatabases(); // shares saved under the old app name
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve([]);
    const req = indexedDB.open("condor-share", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("pending", { keyPath: "id" });
    req.onerror = () => resolve([]);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("pending", "readwrite");
      const all = tx.objectStore("pending").getAll();
      all.onsuccess = () => { tx.objectStore("pending").clear(); };
      tx.oncomplete = () => resolve((all.result ?? []) as Shared[]);
      tx.onerror = () => resolve([]);
    };
  });
}

/** Receives a share (Android share sheet) or a bookmark click, drops it into the last board's inbox, opens that board. */
export default function SharePage() {
  const router = useRouter();
  const [msg, setMsg] = useState("Adding to your board…");
  const ran = useRef(false); // a share must only ever be added once
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      await initApp();
      const q = new URLSearchParams(location.search);
      const shares: Shared[] = [...(await takePending())];
      if (q.get("url") || q.get("text") || q.get("title")) {
        shares.push({ url: q.get("url") ?? undefined, title: q.get("title") ?? undefined, text: q.get("text") ?? undefined });
      }
      const entries = shares.flatMap(entriesFromShare);
      const s = boardStore.getState();
      let id: string | null = null;
      try { id = localStorage.getItem(LAST_BOARD_KEY); } catch { /* ignore */ }
      let board = (id && s.boards[id]) || Object.values(s.boards).sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (!board) board = createBoard("Inbox");
      if (!entries.length) { router.replace(`/b/${board.id}`); return; }
      apply([{ t: "putBoard", board: addToInbox(boardStore.getState().boards[board.id], entries) }], { undoable: false });
      setMsg(entries.length === 1 ? "Added to your inbox" : `Added ${entries.length} things to your inbox`);
      router.replace(`/b/${board.id}?inbox=1`);
    })();
  }, [router]);
  return (
    <ThemeProvider themeId="studio" className="cc-home">
      <p className="cc-home__empty">{msg}</p>
    </ThemeProvider>
  );
}
