"use client";
import { useEffect, useState, type CSSProperties } from "react";
import type { ImageItem } from "@/model/types";
import { imageUrl } from "./blobs";
import { CardLabel } from "./CardLabel";

/** A photo with a border: printed (theme default), none, a thin line, or Polaroid; optional rounding and colour. */
export function ImageCard({ item }: { item: ImageItem }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; imageUrl(item.blobKey).then((u) => { if (on) setSrc(u); }); return () => { on = false; }; }, [item.blobKey]);
  const taped = item.id.charCodeAt(0) % 3 === 0 && (!item.frame || item.frame === "print" || item.frame === "polaroid");
  const frame = item.frame ?? "theme";
  const r = item.radius ?? undefined;
  const style: CSSProperties = {
    ["--pb-frame" as string]: item.frameColor ?? undefined,
    ["--pb-img-radius" as string]: r !== undefined ? `${r}px` : undefined,
  };
  return (
    <div className={`pb-photo pb-photo--${frame}`} style={style}>
      {src ? <img src={src} alt="" draggable={false} /> : <div className="pb-photo__wait" />}
      {taped && <span className="pb-tape" aria-hidden="true" />}
      <CardLabel item={item} />
    </div>
  );
}
