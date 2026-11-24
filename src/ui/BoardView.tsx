"use client";
import { useEffect, useRef, useState } from "react";
import { snapshotOnOpen } from "@/history/store";
import { ingest } from "@/input/usePaste";
import { enrichPending } from "@/items/linkPreview";
import { linkDeps } from "@/items/linkPreviewDeps";
import { viewCenter } from "@/canvas/view";
import { useRouter } from "next/navigation";
import { setActiveTab, tabToShow, useBoardStore } from "@/store/boardStore";
import { ensureTabLoaded, initApp } from "@/persist/bootstrap";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { TopBar } from "./TopBar";
import { Canvas } from "@/canvas/Canvas";
import { themes } from "@/theme/themes";
import { Toolbar } from "./Toolbar";
import { UndoButtons } from "./UndoButtons";
import { ContextMenu } from "./ContextMenu";
import { ReaderPanel } from "./ReaderPanel";
import { Toast } from "./Toast";
import { CropDialog } from "./CropDialog";
import { MeasureDialog } from "./MeasureDialog";

export function BoardView({ boardId }: { boardId: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const board = useBoardStore((s) => s.boards[boardId]);
  const activeTabId = useBoardStore((s) => s.activeTabId);

  const wantedTab = useBoardStore((s) => tabToShow(s, boardId));
  const snapshotted = useRef<string | null>(null);

  useEffect(() => {
    void initApp().then(() => setReady(true));
  }, [boardId]);

  // Pick the tab to show once the board is here. On a device that just joined sync the board can
  // arrive after this page opened (opened by its address before the first sync finished), so this
  // also runs when it turns up, not only on load.
  useEffect(() => {
    if (!ready || !board) return;
    if (wantedTab && wantedTab !== activeTabId) setActiveTab(wantedTab);
    // keep how the board looked before this visit's changes
    if (snapshotted.current !== boardId) { snapshotted.current = boardId; void snapshotOnOpen(boardId); }
  }, [ready, board, boardId, wantedTab, activeTabId]);

  // Load the tab, then fill in any links still waiting for their details (also when back online).
  useEffect(() => {
    if (!activeTabId) return;
    const tab = activeTabId;
    void ensureTabLoaded(tab).then(() => enrichPending(tab, linkDeps));
    const online = () => enrichPending(tab, linkDeps);
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [activeTabId]);

  if (!ready) return <div className="cc-loading" />;
  if (!board) {
    return (
      <ThemeProvider themeId="studio" className="cc-home">
        <p className="cc-home__empty">This board isn’t on this device. <a href="/">Back to your boards</a></p>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider themeId={board.themeId} className="cc-board">
      <TopBar boardId={boardId} onBack={() => router.push("/")} />
      {activeTabId && board.tabOrder.includes(activeTabId) && (
        <Canvas key={activeTabId} tabId={activeTabId} gridStyle={board.grid ?? themes[board.themeId].gridStyle} hand={board.tilt ?? themes[board.themeId].tilt}
          overlay={<><UndoButtons /><Toolbar onImage={() => fileInput.current?.click()} /></>} />
      )}
      <ReaderPanel dark={board.themeId === "dusk"} />
      <ContextMenu />
      <Toast />
      <CropDialog />
      <MeasureDialog />
      <input ref={fileInput} type="file" accept="image/*,application/pdf,.pdf" multiple hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length && activeTabId) void ingest(activeTabId, { files, text: "", html: "" }, viewCenter());
        }} />
    </ThemeProvider>
  );
}
