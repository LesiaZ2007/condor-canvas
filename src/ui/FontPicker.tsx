"use client";
import type { TextFont } from "@/model/types";

export const FONT_CHOICES: { v: TextFont; label: string }[] = [
  { v: "sans", label: "Sans" }, { v: "serif", label: "Serif" }, { v: "rounded", label: "Rounded" },
  { v: "slab", label: "Slab" }, { v: "elegant", label: "Elegant" }, { v: "mono", label: "Mono" },
  { v: "hand", label: "Script" }, { v: "print", label: "Print" }, { v: "typewriter", label: "Typewriter" },
];

/** Each choice is shown in its own typeface. */
export function FontPicker({ value, onPick }: { value: TextFont; onPick: (f: TextFont) => void }) {
  return (
    <div className="pb-fonts" role="radiogroup" aria-label="Font">
      {FONT_CHOICES.map((f) => (
        <button key={f.v} role="radio" aria-checked={f.v === value} className={`pb-font-${f.v}`} onClick={() => onPick(f.v)}>
          {f.label}
        </button>
      ))}
    </div>
  );
}
