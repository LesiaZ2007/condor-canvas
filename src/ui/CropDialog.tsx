"use client";
import { useEffect, useRef, useState } from "react";
import { createStore, useStore } from "zustand";
import type { ImageItem, Rect, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore, nextZ } from "@/store/boardStore";
import { imageUrl, putImageBlob } from "@/items/blobs";
import { browserDeps, fitWithin } from "@/items/images";
import { detailItem, normRect, pixelCrop } from "@/items/crop";
import { selStore } from "@/select/selectTool";
import { showToast } from "./Toast";

export const cropStore = createStore<{ itemId: string | null }>(() => ({ itemId: null }));
export const openCrop = (itemId: string) => cropStore.setState({ itemId });
const close = () => cropStore.setState({ itemId: null });

/** Cuts a stored photo down to a detail and adds it as its own card beside the photo. */
async function makeDetail(src: ImageItem, n: Rect): Promise<string> {
  const url = await imageUrl(src.blobKey);
  if (!url) throw new Error("missing picture");
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob);
  const px = pixelCrop(n, bmp.width, bmp.height);
  const part = await createImageBitmap(bmp, px.x, px.y, px.w, px.h);
  const size = fitWithin(px.w, px.h);
  const out = await browserDeps(async () => {}).encode({ source: part, blob }, size.w, size.h);
  const item = detailItem(src, { ...px, w: size.w, h: size.h }, newId(), nextZ(src.tabId));
  // keep the shape exact even after downscaling
  item.h = Math.round(item.w * (px.h / px.w));
  await putImageBlob(item.blobKey, out);
  apply([{ t: "put", item }]);
  return item.id;
}

export function CropDialog() {
  const itemId = useStore(cropStore, (s) => s.itemId);
  const src = useStore(boardStore, (s) => (itemId ? (s.items[itemId] as ImageItem | undefined) : undefined));
  const [url, setUrl] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ a: Vec; b: Vec } | null>(null);
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setDrag(null); setUrl(null);
    if (!src) return;
    let on = true;
    void imageUrl(src.blobKey).then((u) => { if (on) setUrl(u); });
    return () => { on = false; };
  }, [src?.blobKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!itemId) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [itemId]);

  if (!itemId || !src) return null;
  const local = (e: React.PointerEvent): Vec => {
    const r = imgRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const box = () => { const r = imgRef.current?.getBoundingClientRect(); return { w: r?.width ?? 1, h: r?.height ?? 1 }; };
  const n = drag ? normRect(drag.a, drag.b, box()) : null;
  const usable = !!n && n.w * box().w >= 12 && n.h * box().h >= 12;

  const confirm = async () => {
    if (!n || !usable) return;
    setBusy(true);
    try {
      const id = await makeDetail(src, n);
      selStore.setState({ sel: { itemIds: [id], strokeRefs: [] }, panel: null });
      close();
    } catch {
      showToast("Couldn't crop that picture.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-crop" data-no-canvas role="dialog" aria-label="Crop a detail">
      <p className="pb-crop__hint">Drag over the part you want as its own card.</p>
      <div className="pb-crop__stage">
        {url && (
          <div className="pb-crop__pic"
            onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const p = local(e); setDrag({ a: p, b: p }); }}
            onPointerMove={(e) => { if (drag && e.buttons) { const p = local(e); setDrag((d) => (d ? { ...d, b: p } : d)); } }}>
            <img ref={imgRef} src={url} alt="" draggable={false} />
            {n && (
              <div className="pb-crop__box" style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%`, width: `${n.w * 100}%`, height: `${n.h * 100}%` }} />
            )}
          </div>
        )}
      </div>
      <div className="pb-crop__actions">
        <button onClick={close}>Cancel</button>
        <button className="pb-crop__go" disabled={!usable || busy} onClick={() => void confirm()}>
          {busy ? "Cropping…" : "Make detail card"}
        </button>
      </div>
    </div>
  );
}
