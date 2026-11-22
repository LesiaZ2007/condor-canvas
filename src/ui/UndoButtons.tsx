"use client";
import { useStore } from "zustand";
import { historyState, redo, undo } from "@/store/boardStore";

/** Always-visible undo and redo (phones have no keyboard; two-finger tap still works too). */
export function UndoButtons() {
  const { canUndo, canRedo } = useStore(historyState);
  return (
    <div className="pb-undo" data-no-canvas role="group" aria-label="Undo and redo">
      <button aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => undo()}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7.5 5 4 8.5 7.5 12" /><path d="M4.5 8.5h7a4.5 4.5 0 0 1 0 9H9" />
        </svg>
      </button>
      <button aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => redo()}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12.5 5 16 8.5 12.5 12" /><path d="M15.5 8.5h-7a4.5 4.5 0 0 0 0 9H11" />
        </svg>
      </button>
    </div>
  );
}
