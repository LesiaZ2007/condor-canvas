"use client";
import { useEffect, useRef, useState } from "react";
import { createStore, useStore } from "zustand";
import type { ImageItem, Measure, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore } from "@/store/boardStore";
import { imageUrl } from "@/items/blobs";
import { MeasureMarks } from "@/items/MeasureMarks";
import { calibrate, lengthPx } from "@/items/measure";

export const measureStore = createStore<{ itemId: string | null }>(() => ({ itemId: null }));
export const openMeasure = (itemId: string) => measureStore.setState({ itemId });
const close = () => measureStore.setState({ itemId: null });

type Draft = { kind: "line"; a: Vec; b: Vec } | { kind: "arm"; v: Vec; a: Vec } | { kind: "angle"; v: Vec; a: Vec; b: Vec };
const UNITS = ["mm", "cm", "in"];

export function MeasureDialog() {
  const itemId = useStore(measureStore, (s) => s.itemId);
  const item = useStore(boardStore, (s) => (itemId ? (s.items[itemId] as ImageItem | undefined) : undefined));
  const [url, setUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<"line" | "angle">("line");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [real, setReal] = useState("");
  const [unit, setUnit] = useState("mm");
  const imgRef = useRef<HTMLImageElement>(null);
  const down = useRef(false);

  useEffect(() => {
    setUrl(null); setDraft(null); setPicked(null);
    if (!item) return;
    let on = true;
    void imageUrl(item.blobKey).then((u) => { if (on) setUrl(u); });
    return () => { on = false; };
  }, [item?.blobKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!itemId) return;
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "Escape") { if (draft) setDraft(null); else close(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [itemId, draft]);
  useEffect(() => { setDraft(null); }, [mode]);
  useEffect(() => { if (item?.scale) setUnit(item.scale.unit); }, [item?.scale]);

  if (!itemId || !item) return null;
  const measures = item.measures ?? [];
  const save = (patch: Partial<ImageItem>) => apply([{ t: "put", item: { ...item, ...patch, updatedAt: Date.now() } }]);
  const at = (e: React.PointerEvent): Vec => {
    const r = imgRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const bigEnough = (a: Vec, b: Vec) => {
    const r = imgRef.current!.getBoundingClientRect();
    return Math.hypot((b.x - a.x) * r.width, (b.y - a.y) * r.height) >= 8;
  };

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    down.current = true;
    const p = at(e);
    setPicked(null);
    if (mode === "line") setDraft({ kind: "line", a: p, b: p });
    else if (draft?.kind === "arm") setDraft({ kind: "angle", v: draft.v, a: draft.a, b: p });
    else setDraft({ kind: "arm", v: p, a: p });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!down.current || !draft) return;
    const p = at(e);
    setDraft(draft.kind === "line" ? { ...draft, b: p } : draft.kind === "arm" ? { ...draft, a: p } : { ...draft, b: p });
  };
  const onUp = () => {
    down.current = false;
    if (!draft) return;
    if (draft.kind === "line") {
      if (bigEnough(draft.a, draft.b)) { const m: Measure = { id: newId(), kind: "line", a: draft.a, b: draft.b }; save({ measures: [...measures, m] }); setPicked(m.id); }
      setDraft(null);
    } else if (draft.kind === "arm") {
      if (!bigEnough(draft.v, draft.a)) setDraft(null);
    } else {
      if (bigEnough(draft.v, draft.b)) { const m: Measure = { id: newId(), kind: "angle", a: draft.a, v: draft.v, b: draft.b }; save({ measures: [...measures, m] }); setPicked(m.id); }
      setDraft(null);
    }
  };

  const shown: Measure[] = [...measures];
  if (draft?.kind === "line") shown.push({ id: "draft", ...draft });
  if (draft?.kind === "arm") shown.push({ id: "draft", kind: "line", a: draft.v, b: draft.a });
  if (draft?.kind === "angle") shown.push({ id: "draft", kind: "angle", a: draft.a, v: draft.v, b: draft.b });
  const sel = measures.find((m) => m.id === picked);
  const hint = mode === "line"
    ? "Drag along something to measure it."
    : draft?.kind === "arm" ? "Now drag the second arm from the same corner." : "Drag the first arm out from the corner of the angle.";
  const setScale = () => {
    if (sel?.kind !== "line") return;
    const s = calibrate(lengthPx(sel.a, sel.b, item.naturalW, item.naturalH), Number(real.replace(",", ".")), unit);
    if (s) { save({ scale: s }); setReal(""); }
  };

  return (
    <div className="pb-crop pb-measure" data-no-canvas role="dialog" aria-label="Measure">
      <div className="pb-measure__top">
        <div className="pb-seg pb-measure__mode" role="radiogroup" aria-label="Measure with">
          <button role="radio" aria-checked={mode === "line"} onClick={() => setMode("line")}>Ruler</button>
          <button role="radio" aria-checked={mode === "angle"} onClick={() => setMode("angle")}>Angle</button>
        </div>
        <p className="pb-crop__hint">{hint}</p>
      </div>
      <div className="pb-crop__stage">
        {url && (
          <div className="pb-crop__pic pb-measure__pic" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { down.current = false; setDraft(null); }}>
            <img ref={imgRef} src={url} alt="" draggable={false} />
            <MeasureMarks measures={shown} scale={item.scale} natW={item.naturalW} natH={item.naturalH} picked={picked}
              onPick={(id) => setPicked(id)} />
          </div>
        )}
      </div>
      <div className="pb-crop__actions pb-measure__actions">
        {sel?.kind === "line" && (
          <form className="pb-measure__scale" onSubmit={(e) => { e.preventDefault(); setScale(); }}>
            <label htmlFor="pb-measure-real">This line is</label>
            <input id="pb-measure-real" inputMode="decimal" value={real} onChange={(e) => setReal(e.target.value)} placeholder="40" />
            <select aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </select>
            <button type="submit" disabled={!real.trim()}>Set scale</button>
          </form>
        )}
        {sel && <button onClick={() => { save({ measures: measures.filter((m) => m.id !== sel.id) }); setPicked(null); }}>Delete</button>}
        {!sel && measures.length > 0 && <button onClick={() => save({ measures: [], scale: undefined })}>Clear all</button>}
        <button className="pb-crop__go" onClick={close}>Done</button>
      </div>
    </div>
  );
}
