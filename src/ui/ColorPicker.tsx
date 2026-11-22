"use client";
import { useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { hexToHsv, hsvToHex, loadRecent, normalizeHex, paint, pushRecent, saveRecent, type Hsv } from "./colors";

/** Palette grid, recent colours, and a full picker: saturation/brightness square, hue strip, hex field. */
export function ColorPicker({ palette, value, onPick }: { palette: string[]; value: string; onPick: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(normalizeHex(value) ?? "#24407a"));
  const [hex, setHex] = useState(value);
  useEffect(() => { setRecent(loadRecent()); }, []);
  useEffect(() => { setHex(value); const n = normalizeHex(value); if (n && n !== hsvToHex(hsv)) setHsv(hexToHsv(n)); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const choose = (c: string, remember = true) => {
    onPick(c);
    if (remember && !palette.includes(c)) { const r = pushRecent(recent, c); setRecent(r); saveRecent(r); }
  };
  const fromHsv = (h: Hsv, remember = false) => { setHsv(h); const c = hsvToHex(h); setHex(c); choose(c, remember); };

  const sv = useRef<HTMLDivElement>(null);
  const dragSv = (e: RPE<HTMLDivElement>, remember = false) => {
    const r = sv.current!.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    fromHsv({ ...hsv, s, v }, remember);
  };

  return (
    <div className="pb-picker">
      <div className="pb-picker__grid">
        {palette.map((c) => (
          <button key={c} className="pb-swatch" aria-label={c === "auto" ? "Theme colour" : `Colour ${c}`} title={c === "auto" ? "Theme colour: follows the board theme" : undefined} aria-pressed={c === value}
            style={{ ["--sw" as string]: paint(c) }} onClick={() => choose(c)} />
        ))}
        <button className="pb-swatch pb-swatch--more" aria-label="More colours" aria-expanded={open} onClick={() => setOpen((o) => !o)} />
      </div>
      {recent.length > 0 && (
        <div className="pb-picker__recent" aria-label="Recent colours">
          {recent.map((c) => (
            <button key={c} className="pb-swatch pb-swatch--sm" aria-label={`Recent ${c}`} aria-pressed={c === value}
              style={{ ["--sw" as string]: paint(c) }} onClick={() => choose(c)} />
          ))}
        </div>
      )}
      {open && (
        <div className="pb-picker__full">
          <div ref={sv} className="pb-picker__sv" style={{ ["--hue" as string]: `hsl(${hsv.h} 100% 50%)` }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dragSv(e); }}
            onPointerMove={(e) => { if (e.buttons) dragSv(e); }}
            onPointerUp={(e) => dragSv(e, true)}>
            <span className="pb-picker__knob" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hsvToHex(hsv) }} />
          </div>
          <input className="pb-picker__hue" type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label="Hue"
            onChange={(e) => fromHsv({ ...hsv, h: Number(e.target.value) })}
            onPointerUp={() => choose(hsvToHex(hsv), true)} />
          <label className="pb-picker__hex">
            <span className="pb-picker__chip" style={{ background: normalizeHex(hex) ?? value }} />
            <input value={hex} aria-label="Hex colour" spellCheck={false}
              onChange={(e) => { setHex(e.target.value); const n = normalizeHex(e.target.value); if (n) { setHsv(hexToHsv(n)); choose(n, false); } }}
              onBlur={() => { const n = normalizeHex(hex); if (n) choose(n, true); else setHex(value); }} />
          </label>
        </div>
      )}
    </div>
  );
}
