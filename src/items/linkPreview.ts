import type { LinkItem } from "@/model/types";
import { apply, boardStore } from "@/store/boardStore";
import { videoInfo } from "./video";
import { screenshotUrl } from "@/server/meta";

export const LINK_W = 300;
export const TEXT_H = 92;
export const SNAP_H = 158; // ~1.91:1, the usual share-image shape
const MAX_TRIES = 3;

export type Preview = { title?: string; site?: string; description?: string; image?: string; frameable?: boolean };

export const needsPreview = (l: LinkItem) => !l.fetchedAt && (l.previewTries ?? 0) < MAX_TRIES;

/** The card after its page details arrive. Your own label is never replaced. */
export function applyPreview(l: LinkItem, p: Preview, snapshotKey: string | null): LinkItem {
  const next: LinkItem = {
    ...l,
    title: p.title ?? l.title,
    site: p.site ?? l.site,
    description: p.description ?? l.description,
    frameable: p.frameable ?? l.frameable,
    fetchedAt: Date.now(),
  };
  if (videoInfo(l.url)) return next; // videos keep their own shape and thumbnail
  if (snapshotKey) { next.snapshotKey = snapshotKey; next.w = LINK_W; next.h = SNAP_H + TEXT_H; }
  else if (!next.snapshotKey) next.h = TEXT_H;
  return next;
}

type Deps = {
  fetchJson: (path: string) => Promise<Preview>;
  storeImage: (url: string) => Promise<string | null>;
};

const inFlight = new Set<string>();

/** Fetches a link's details once (and its picture), then updates the card without an undo step. */
export async function enrichLink(id: string, deps: Deps): Promise<void> {
  const l = boardStore.getState().items[id];
  if (!l || l.kind !== "link" || !needsPreview(l) || inFlight.has(id)) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  inFlight.add(id);
  try {
    const p = await deps.fetchJson(`/api/preview?url=${encodeURIComponent(l.url)}`);
    let key = p.image && !videoInfo(l.url) ? await deps.storeImage(p.image).catch(() => null) : null;
    // the share picture refused to download (hotlink protection etc.): use a screenshot of the page
    if (!key && !videoInfo(l.url) && p.image && !p.image.includes("/mshots/")) key = await deps.storeImage(screenshotUrl(l.url)).catch(() => null);
    const cur = boardStore.getState().items[id];
    if (cur?.kind === "link") apply([{ t: "put", item: applyPreview(cur, p, key) }], { undoable: false });
  } catch {
    const cur = boardStore.getState().items[id];
    if (cur?.kind === "link") apply([{ t: "put", item: { ...cur, previewTries: (cur.previewTries ?? 0) + 1 } }], { undoable: false });
  } finally {
    inFlight.delete(id);
  }
}

/** Retry every link on a tab that is still waiting for its details (e.g. pasted offline). */
export function enrichPending(tabId: string, deps: Deps): void {
  for (const it of Object.values(boardStore.getState().items)) {
    if (it.tabId === tabId && it.kind === "link" && needsPreview(it)) void enrichLink(it.id, deps);
  }
}
