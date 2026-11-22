"use client";
import { useEffect } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { undo } from "@/store/boardStore";

type ToastState = { msg: string | null; undoable: boolean; key: number };
const toastStore = createStore<ToastState>(() => ({ msg: null, undoable: false, key: 0 }));

/** A short notice at the top of the board, optionally with Undo. */
export function showToast(msg: string, undoable = false) {
  toastStore.setState((s) => ({ msg, undoable, key: s.key + 1 }));
}

export function Toast() {
  const { msg, undoable, key } = useStore(toastStore);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => toastStore.setState({ msg: null }), 6000);
    return () => clearTimeout(id);
  }, [key, msg]);
  if (!msg) return null;
  return (
    <div className="pb-toast" role="status" data-no-canvas>
      <span>{msg}</span>
      {undoable && <button onClick={() => { undo(); toastStore.setState({ msg: null }); }}>Undo</button>}
    </div>
  );
}
