"use client";
import { useSaveStatus } from "@/persist/autosave";

export function SaveNotice() {
  const status = useSaveStatus();
  if (status === "ok") return null;
  return (
    <span className="pb-savenotice" role="status">
      {status === "unavailable" ? "Not saving on this device" : "Couldn’t save — retrying"}
    </span>
  );
}
