import type { ThemeId } from "@/model/types";
export type { ThemeId };

export type ThemeTokens = {
  name: string;
  bg: string; bar: string; dot: string; ink: string; muted: string; card: string;
  accent: string; pen: string; sticky: string; shadow: string; line: string;
  radius: number; tilt: boolean; gridStyle: "dots" | "lines";
  headingFont: string; uiFont: string;
};

export const themes: Record<ThemeId, ThemeTokens> = {
  studio: {
    name: "Studio desk",
    bg: "#f5f2ed", bar: "#ebe6df", dot: "#d9d2c7", ink: "#2e2a26", muted: "#857b70", card: "#ffffff",
    accent: "#24407a", pen: "#24407a", sticky: "#f4cdbd", line: "#ddd5c9",
    shadow: "0 1px 2px rgba(50,35,20,.10), 0 8px 18px rgba(50,35,20,.08)",
    radius: 4, tilt: true, gridStyle: "dots",
    headingFont: "var(--font-serif)", uiFont: "var(--font-sans)",
  },
  clean: {
    name: "Clean & bright",
    bg: "#f8f8f6", bar: "#ffffff", dot: "#e2e2e0", ink: "#1c1c1e", muted: "#6e6e73", card: "#ffffff",
    accent: "#4a63d0", pen: "#4a63d0", sticky: "#cfe6d4", line: "#ebebe8",
    shadow: "0 1px 2px rgba(0,0,0,.05), 0 6px 16px rgba(0,0,0,.06)",
    radius: 12, tilt: false, gridStyle: "dots",
    headingFont: "var(--font-sans)", uiFont: "var(--font-sans)",
  },
  dusk: {
    name: "Drafting table",
    bg: "#2f3a4c", bar: "#273141", dot: "#3a4760", ink: "#eef2f8", muted: "#a7b5ca", card: "#3a4659",
    accent: "#4fb3e0", pen: "#93deff", sticky: "#f1cf7f", line: "#4a586f",
    shadow: "0 6px 18px rgba(0,0,0,.22)",
    radius: 8, tilt: false, gridStyle: "lines",
    headingFont: "var(--font-sans)", uiFont: "var(--font-sans)",
  },
};

export function themeVars(id: ThemeId): Record<string, string> {
  const t = themes[id];
  return {
    "--pb-bg": t.bg, "--pb-bar": t.bar, "--pb-dot": t.dot, "--pb-ink": t.ink, "--pb-muted": t.muted,
    "--pb-card": t.card, "--pb-accent": t.accent, "--pb-pen": t.pen, "--pb-sticky": t.sticky,
    "--pb-line": t.line, "--pb-shadow": t.shadow, "--pb-radius": `${t.radius}px`,
    "--pb-heading": t.headingFont, "--pb-ui": t.uiFont,
  };
}
