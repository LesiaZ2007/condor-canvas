"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Canvas } from "@/canvas/Canvas";
import { viewCenter } from "@/canvas/view";
import { buildDemoBoardState, DEMO_BOARD_ID } from "@/demo/sampleBoard";
import { ingest } from "@/input/usePaste";
import { resetStore, useBoardStore } from "@/store/boardStore";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { themes } from "@/theme/themes";
import { ContextMenu } from "./ContextMenu";
import { CropDialog } from "./CropDialog";
import { MeasureDialog } from "./MeasureDialog";
import { ReaderPanel } from "./ReaderPanel";
import { Toast } from "./Toast";
import { Toolbar } from "./Toolbar";
import { TopBar } from "./TopBar";
import { UndoButtons } from "./UndoButtons";

/** Interactive sample board kept purely in memory without touching saved boards or sync. */
export function DemoBoardView() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const board = useBoardStore((s) => s.boards[DEMO_BOARD_ID]);
  const activeTabId = useBoardStore((s) => s.activeTabId);

  useEffect(() => {
    resetStore(buildDemoBoardState());
    setReady(true);
    return () => resetStore();
  }, []);

  useEffect(() => {
    if (ready && !board) resetStore(buildDemoBoardState());
  }, [ready, board]);

  if (!ready || !board) return <div className="cc-loading" />;

  return (
    <ThemeProvider themeId={board.themeId} className="cc-board">
      <TopBar boardId={DEMO_BOARD_ID} onBack={() => router.push("/")} demo />
      {activeTabId && board.tabOrder.includes(activeTabId) && (
        <Canvas
          key={activeTabId}
          tabId={activeTabId}
          gridStyle={board.grid ?? themes[board.themeId].gridStyle}
          hand={board.tilt ?? themes[board.themeId].tilt}
          overlay={<><UndoButtons /><Toolbar onImage={() => fileInput.current?.click()} /></>}
        />
      )}
      <ReaderPanel dark={board.themeId === "dusk"} />
      <ContextMenu />
      <Toast />
      <CropDialog />
      <MeasureDialog />
      <input
        ref={fileInput}
        type="file"
        accept="image/*,application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length && activeTabId) void ingest(activeTabId, { files, text: "", html: "" }, viewCenter());
        }}
      />
    </ThemeProvider>
  );
}
