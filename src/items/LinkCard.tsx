"use client";
import type { LinkItem } from "@/model/types";

export function splitUrl(url: string): { site: string; rest: string } {
  try {
    const u = new URL(url);
    const rest = decodeURIComponent(u.pathname + u.search).replace(/\/$/, "");
    return { site: u.hostname.replace(/^www\./, ""), rest: rest || "" };
  } catch {
    return { site: url, rest: "" };
  }
}

/** Phase 1 link card: the site and path; Phase 2 adds the page's title and snapshot. */
export function LinkCard({ item }: { item: LinkItem }) {
  const { site, rest } = splitUrl(item.url);
  return (
    <div className="pb-link">
      <span className="pb-link__mark" aria-hidden="true">{site.charAt(0).toUpperCase()}</span>
      <span className="pb-link__text">
        <span className="pb-link__site">{item.label || item.title || site}</span>
        <span className="pb-link__path">{item.label || item.title ? site + rest : rest || item.url}</span>
      </span>
      <a className="pb-link__open" href={item.url} target="_blank" rel="noreferrer noopener" data-no-canvas
        onPointerDown={(e) => e.stopPropagation()}>Open</a>
    </div>
  );
}
