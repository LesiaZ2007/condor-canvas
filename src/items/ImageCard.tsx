"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ImageItem } from "@/model/types";
import { imageUrl } from "./blobs";
import { CardLabel } from "./CardLabel";
import { MeasureMarks, useImgBox } from "./MeasureMarks";

/** A photo with a border: printed (theme default), none, a thin line, or Polaroid; optional rounding and colour. */
export function ImageCard({ item }: { item: ImageItem }) {
  const [src, setSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => { let on = true; imageUrl(item.blobKey).then((u) => { if (on) setSrc(u); }); return () => { on = false; }; }, [item.blobKey]);
  const measured = !!src && !!item.measures?.length;
  const box = useImgBox(imgRef, measured);
  const taped = item.id.charCodeAt(0) % 3 === 0 && (!item.frame || item.frame === "print" || item.frame === "polaroid");
  const frame = item.frame ?? "theme";
  const r = item.radius ?? undefined;
  const style: CSSProperties = {
    ["--cc-frame" as string]: item.frameColor ?? undefined,
    ["--cc-img-radius" as string]: r !== undefined ? `${r}px` : undefined,
  };
  return (
    <div className={`cc-photo cc-photo--${frame}`} style={style}>
      {src ? <img ref={imgRef} src={src} alt="" draggable={false} /> : <div className="cc-photo__wait" />}
      {measured && box && (
        <div className="cc-photo__marks" style={box}>
          <MeasureMarks measures={item.measures!} scale={item.scale} natW={item.naturalW} natH={item.naturalH} />
        </div>
      )}
      {taped && <span className="cc-tape" aria-hidden="true" />}
      <CardLabel item={item} />
    </div>
  );
}
