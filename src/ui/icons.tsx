import type { ReactNode, SVGProps } from "react";

/** One family: 20px grid, 1.6 stroke, round caps and joins, slightly hand-set curves. */
function Icon({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}

export const IconBack = () => <Icon><path d="M12 4.5 6.5 10l5.5 5.5" /></Icon>;
export const IconPlus = () => <Icon><path d="M10 4.5v11M4.5 10h11" /></Icon>;
export const IconSelect = () => <Icon><path d="M5 3.5l10 5.2-4.4 1.2-1.9 4.6z" /></Icon>;
export const IconPen = () => <Icon><path d="M13.6 3.6a1.8 1.8 0 0 1 2.6 2.6L7.4 15 4 16l1-3.4z" /><path d="M12.4 4.8l2.8 2.8" /></Icon>;
export const IconHighlighter = () => <Icon><path d="M12 3.5l4.5 4.5-6.2 6.2H6.8V10.7z" /><path d="M6.8 14.2 4 17h4.6" /></Icon>;
export const IconEraser = () => <Icon><path d="M8.2 16.5h8" /><path d="M3.9 12.6 11.5 5a1.6 1.6 0 0 1 2.3 0l2.2 2.2a1.6 1.6 0 0 1 0 2.3l-6.9 6.9H7.7z" /><path d="M7.4 9.1l3.8 3.8" /></Icon>;
export const IconText = () => <Icon><path d="M4.5 5h11M10 5v11M8 16h4" /></Icon>;
export const IconSticky = () => <Icon><path d="M4 4.5h12v7.5l-4 4H4z" /><path d="M16 12h-4v4" /></Icon>;
export const IconShape = () => <Icon><rect x="3.5" y="5" width="8.5" height="8.5" rx="1" /><circle cx="13" cy="12.5" r="3.6" /></Icon>;
export const IconArrow = () => <Icon><path d="M4 15.5C7 9.5 10 7 15.5 5" /><path d="M11 4.4l4.5.6-1.6 4.2" /></Icon>;
export const IconImage = () => <Icon><rect x="3" y="4.5" width="14" height="11" rx="1.2" /><path d="m4.5 14 4-4 3 3 2-2 2.5 2.5" /><circle cx="13" cy="8" r="1.2" /></Icon>;

/** The condor mark, in line art: shoulders, scalloped ruff, bare head with a comb, hooked beak. Drawn in the text colour. */
export function CondorMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.6 31.2C3.6 27 4.9 24.2 7 22.8M28.4 31.2c0-4.2-1.3-7-3.4-8.4" />
      <path d="M10.4 31.2q.8-3.4 3.1-5.1M21.6 31.2q-.8-3.4-3.1-5.1" />
      <path d="M6.4 22.4a1.9 1.9 0 0 1 3-2.5a1.9 1.9 0 0 1 3.2-1.4a1.9 1.9 0 0 1 3.4-.5a1.9 1.9 0 0 1 3.4.5a1.9 1.9 0 0 1 3.2 1.4a1.9 1.9 0 0 1 3 2.5Q16 26.4 6.4 22.4z" />
      <path d="M12.6 15.6l-.4 2.5M18.6 15.2l.4 2.6" />
      <ellipse cx="15.2" cy="10.8" rx="6.1" ry="5.3" />
      <path d="M20.75 8.6c3.75-.8 6.35 1 6.35 4 0 1.2-.5 2.2-1.5 2.8 0-1.4-1-2.2-2.4-2.3l-2.45-.1" />
      <path d="M11 7c.5-3.4 3.5-4 4.5-2.4 1-1.2 3.5-.8 3 1.7" />
      <circle cx="17.4" cy="9.8" r=".95" fill="currentColor" stroke="none" />
    </svg>
  );
}
