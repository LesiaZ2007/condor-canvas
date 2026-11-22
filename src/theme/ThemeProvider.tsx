"use client";
import type { CSSProperties, ReactNode } from "react";
import { themeVars, type ThemeId } from "./themes";

export function ThemeProvider({ themeId, children, className }: { themeId: ThemeId; children: ReactNode; className?: string }) {
  return (
    <div className={`pb-theme ${className ?? ""}`} data-theme={themeId} style={themeVars(themeId) as CSSProperties}>
      {children}
    </div>
  );
}
