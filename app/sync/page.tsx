"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { enableSync, syncStore } from "@/sync/engine";
import { CODE_RE, normalizeCode } from "@/sync/protocol";
import { ThemeProvider } from "@/theme/ThemeProvider";

/** Opened from a sync link (/sync#code): joins this device, then goes to the boards. The code never reaches the server in the URL. */
export default function SyncLink() {
  const router = useRouter();
  const [msg, setMsg] = useState("Joining sync…");
  useEffect(() => {
    const code = normalizeCode(location.hash.slice(1));
    history.replaceState(null, "", "/sync");
    if (!CODE_RE.test(code)) { setMsg("That sync link isn’t complete. Copy it again from your other device."); return; }
    if (syncStore.getState().code === code) { router.replace("/"); return; }
    void enableSync(code).then(() => router.replace("/"), () => setMsg("Couldn’t join sync. Try again."));
  }, [router]);
  return (
    <ThemeProvider themeId="studio" className="pb-home">
      <p className="pb-home__empty" role="status">{msg}</p>
    </ThemeProvider>
  );
}
