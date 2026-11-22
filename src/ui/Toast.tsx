"use client";
import { useEffect } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { historyMark, undo } from "@/store/boardStore";

type ToastState = { msg: string | null; undoable: boolean; key: number; mark: number };
const toastStore = createStore<ToastState>(() => ({ msg: null, undoable: false, key: 0, mark: 0 }));

/** A short notice at the top of the board, optionally with Undo. */
export function showToast(msg: string, undoable = false) {
  toastStore.setState((s) => ({ msg, undoable, key: s.key + 1, mark: historyMark() }));
}

export function Toast() {
  const { msg, undoable, key, mark } = useStore(toastStore);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => toastStore.setState({ msg: null }), 6000);
    return () => clearTimeout(id);
  }, [key, msg]);
  if (!msg) return null;
  return (
    <div className="pb-toast" role="status" data-no-canvas>
      <span>{msg}</span>
      {undoable && <button onClick={() => {
        // only undo the action this notice is about — not something done since
        if (historyMark() === mark) undo();
        toastStore.setState({ msg: null });
      }}>Undo</button>}
    </div>
  );
}
