"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBoard, useBoardStore } from "@/store/boardStore";
import { initApp } from "@/persist/bootstrap";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { PuffinMark, IconPlus } from "./icons";
import { timeAgo, tiltFor } from "./format";

export function BoardList() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const boards = useBoardStore((s) => s.boards);
  const tabs = useBoardStore((s) => s.tabs);
  useEffect(() => { initApp().then(() => setReady(true)); }, []);

  const list = Object.values(boards).sort((a, b) => b.updatedAt - a.updatedAt);
  const make = () => { const b = createBoard("Untitled board"); router.push(`/b/${b.id}`); };

  return (
    <ThemeProvider themeId="studio" className="pb-home">
      <header className="pb-home__head">
        <PuffinMark size={28} />
        <h1>Puffin Board</h1>
      </header>
      {ready && list.length === 0 && (
        <p className="pb-home__empty">Start a board for the project you’re collecting things for.</p>
      )}
      <ul className="pb-sheets">
        <li>
          <button className="pb-sheet pb-sheet--new" onClick={make}>
            <IconPlus />
            <span>New board</span>
          </button>
        </li>
        {list.map((b) => (
          <li key={b.id}>
            <button className={`pb-sheet ${b.tabOrder.length > 1 ? "pb-sheet--stack" : ""}`}
              style={{ rotate: `${tiltFor(b.id, 1.4)}deg` }} onClick={() => router.push(`/b/${b.id}`)}>
              <span className="pb-sheet__tabs" aria-hidden="true">
                {b.tabOrder.slice(0, 5).map((t) => <span key={t}>{tabs[t]?.name}</span>)}
              </span>
              <span className="pb-sheet__name">{b.name}</span>
              <span className="pb-sheet__meta">
                {b.tabOrder.length} {b.tabOrder.length === 1 ? "tab" : "tabs"}, edited {timeAgo(b.updatedAt)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </ThemeProvider>
  );
}
