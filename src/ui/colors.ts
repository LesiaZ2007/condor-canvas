export type Hsv = { h: number; s: number; v: number };

export function normalizeHex(input: string): string | null {
  let s = input.trim().toLowerCase().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split("").map((c) => c + c).join("");
  return /^[0-9a-f]{6}$/.test(s) ? `#${s}` : null;
}

export function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return "#" + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

export function pushRecent(list: string[], c: string, max = 8): string[] {
  return [c, ...list.filter((x) => x !== c)].slice(0, max);
}

/**
 * Curated ink palette: neutrals, then deep → light across the hue circle.
 * Deliberately few oranges; earthy and cool tones carry most of it.
 */
export const INK_PALETTE = [
  "auto",
  // neutrals
  "#1f1d1b", "#4a4642", "#8a847c", "#ffffff",
  // deep inks
  "#24407a", "#1f6f8b", "#2f6b4f", "#5a4a8a", "#8a2f4a", "#a8323e",
  // mid
  "#3f7fd0", "#2aa198", "#5c9e45", "#9b6fd6", "#d0568d", "#c79a2a",
  // soft
  "#9cc0ec", "#94d3c8", "#b5d99a", "#cdb8ef", "#f0b3cf", "#ead08a",
];
export const HL_PALETTE = ["#b9d3ef", "#bfe0c7", "#dccbf0", "#f5c6d8", "#d8e89a", "#a9e1e3", "#f4cdbd", "#e6dcc8"];

const RECENT_KEY = "cc-recent-colors";
export function loadRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); } catch { return []; }
}
export function saveRecent(list: string[]): void {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

/** "auto" follows the board theme (pen ink on light boards, bright ink on the dark one). */
export const AUTO = "auto";
export const paint = (c: string | undefined | null, themed = "var(--cc-pen)") => (!c || c === AUTO ? themed : c);
