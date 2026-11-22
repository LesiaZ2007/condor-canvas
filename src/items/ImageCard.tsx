"use client";
import { useEffect, useState } from "react";
import type { ImageItem } from "@/model/types";
import { imageUrl } from "./blobs";
import { CardLabel } from "./CardLabel";

/** A printed photo: white border, soft shadow, sometimes a strip of tape. */
export function ImageCard({ item }: { item: ImageItem }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; imageUrl(item.blobKey).then((u) => { if (on) setSrc(u); }); return () => { on = false; }; }, [item.blobKey]);
  const taped = item.id.charCodeAt(0) % 3 === 0;
  return (
    <div className="pb-photo">
      {src ? <img src={src} alt="" draggable={false} /> : <div className="pb-photo__wait" />}
      {taped && <span className="pb-tape" aria-hidden="true" />}
      <CardLabel item={item} />
    </div>
  );
}
