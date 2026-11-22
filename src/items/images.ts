import type { ImageItem, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, nextZ, type Op } from "@/store/boardStore";


export const MAX_EDGE = 2500;
export const PLACE_W = 480;
const GAP = 28;

export function fitWithin(w: number, h: number, max = MAX_EDGE): { w: number; h: number } {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * s), h: Math.round(h * s) };
}

export type ImageDeps = {
  decode(b: Blob): Promise<{ width: number; height: number; source?: CanvasImageSource }>;
  encode(src: { source?: CanvasImageSource; blob: Blob }, w: number, h: number): Promise<Blob>;
  putBlob(key: string, blob: Blob): Promise<void>;
};

/** Browser implementations: createImageBitmap + (Offscreen)Canvas, WebP with JPEG fallback. */
export function browserDeps(putBlob: ImageDeps["putBlob"]): ImageDeps {
  return {
    async decode(b) {
      const bmp = await createImageBitmap(b, { imageOrientation: "from-image" });
      return { width: bmp.width, height: bmp.height, source: bmp };
    },
    async encode({ source }, w, h) {
      const canvas: OffscreenCanvas | HTMLCanvasElement =
        typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source!, 0, 0, w, h);
      if ("convertToBlob" in canvas) {
        const webp = await canvas.convertToBlob({ type: "image/webp", quality: 0.85 });
        return webp.type === "image/webp" ? webp : canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
      }
      return new Promise((res) => (canvas as HTMLCanvasElement).toBlob((b) => res(b!), "image/webp", 0.85));
    },
    putBlob,
  };
}

/** Decodes, downscales to ≤2500 px, stores the result (never the original) and places a row of cards. */
export async function addImages(
  tabId: string, files: Blob[], at: Vec, deps: ImageDeps,
  /** column: one below another (PDF pages), each `width` wide */
  opts: { column?: boolean; width?: number } = {},
): Promise<{ ids: string[]; failed: number; storageFull: boolean }> {
  let failed = 0, storageFull = false;
  const ops: Op[] = [];
  let x = at.x, y = at.y;
  let z = nextZ(tabId);
  for (const file of files) {
    let decoded;
    try { decoded = await deps.decode(file); } catch { failed++; continue; }
    const size = fitWithin(decoded.width, decoded.height);
    const blob = await deps.encode({ source: decoded.source, blob: file }, size.w, size.h);
    if (decoded.source && "close" in decoded.source) (decoded.source as ImageBitmap).close();
    const key = newId();
    // If storage is full the image still goes on the board (kept in memory); the save notice says so.
    try { await deps.putBlob(key, blob); } catch { storageFull = true; }
    const w = Math.min(opts.width ?? PLACE_W, size.w);
    const h = Math.round((w / size.w) * size.h);
    const id = newId();
    const item: ImageItem = {
      id, tabId, kind: "image", blobKey: key, naturalW: size.w, naturalH: size.h,
      x, y, w, h, z: z++, rot: 0, updatedAt: 0,
    };
    ops.push({ t: "put", item });
    if (opts.column) y += h + GAP;
    else x += w + GAP;
  }
  apply(ops);
  return { ids: ops.map((o) => (o.t === "put" ? o.item.id : "")), failed, storageFull };
}
