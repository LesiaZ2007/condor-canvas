"use client";
import { newId } from "@/model/ids";
import { browserDeps, fitWithin } from "./images";
import { putImageBlob } from "./blobs";
import type { Preview } from "./linkPreview";

/** Browser side of link previews: our own server routes, then the picture shrunk and kept on this device. */
export const linkDeps = {
  async fetchJson(path: string): Promise<Preview> {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`preview ${r.status}`);
    return r.json();
  },
  async storeImage(url: string): Promise<string | null> {
    const r = await fetch(`/api/image?url=${encodeURIComponent(url)}`);
    if (!r.ok) return null;
    const deps = browserDeps(putImageBlob);
    const decoded = await deps.decode(await r.blob());
    const size = fitWithin(decoded.width, decoded.height, 900);
    const blob = await deps.encode({ source: decoded.source, blob: new Blob() }, size.w, size.h);
    const key = newId();
    await putImageBlob(key, blob);
    return key;
  },
};
