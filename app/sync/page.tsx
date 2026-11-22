"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { enableSync, syncStore } from "@/sync/engine";
import { CODE_RE } from "@/sync/protocol";
import { applyPrefs, readSyncHash } from "@/move/move";
import { ThemeProvider } from "@/theme/ThemeProvider";

/** Opened from a sync link (/sync#code): joins this device, then goes to the boards. The code never reaches the server in the URL. */
export default function SyncLink() {
  const router = useRouter();
  const [msg, setMsg] = useState("Joining sync…");
  useEffect(() => {
    const { code, prefs } = readSyncHash(location.hash);
    history.replaceState(null, "", "/sync");
    if (!CODE_RE.test(code)) { setMsg("That sync link isn’t complete. Copy it again from your other device."); return; }
    // settings carried over from the old Puffin Board address
    const carried = Object.keys(prefs).length > 0;
    applyPrefs(prefs);
    // a full load afterwards, so carried settings are read fresh
    const home = () => (carried ? location.replace("/") : router.replace("/"));
    if (syncStore.getState().code === code) { home(); return; }
    if (carried) setMsg("Bringing your boards over…");
    void enableSync(code).then(home, () => setMsg("Couldn’t join sync. Try again."));
  }, [router]);
  return (
    <ThemeProvider themeId="studio" className="cc-home">
      <p className="cc-home__empty" role="status">{msg}</p>
    </ThemeProvider>
  );
}
