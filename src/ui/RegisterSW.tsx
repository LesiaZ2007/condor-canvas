"use client";
import { useEffect } from "react";

/** Registers the offline app shell in production builds only (dev reloads would fight the cache). */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
