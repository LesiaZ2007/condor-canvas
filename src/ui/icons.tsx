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

/** Soaring Andean condor mark with fingered primary wingspan and collar gap. Drawn in the text colour. */
export function CondorMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M16.1 4.6c1.5 0 2.6.8 3 1.9h2.2c.9 0 1.4.6 1.2 1.4-.4-.4-1-.6-1.7-.6h-1.8c-.2 1.3-1.2 2.2-2.7 2.2-1.4 0-2.5-.9-2.5-2.3 0-1.6 1-2.6 2.3-2.6Z" />
      <path d="M1.4 9.1C7.1 7.6 11.6 9 14.1 11.8c.5.6 1.2.9 1.9.9s1.4-.3 1.9-.9C20.4 9 24.9 7.6 30.6 9.1l-3.5 1.5 2.7 1.3-3.8.8 2 1.3-4 .4 1.3 1.3c-3.7 0-6.2.8-7.6 2.8l2.6 5.1a8.8 8.8 0 0 1-4.3 1.2 8.8 8.8 0 0 1-4.3-1.2l2.6-5.1c-1.4-2-3.9-2.8-7.6-2.8l1.3-1.3-4-.4 2-1.3-3.8-.8 2.7-1.3-3.5-1.5Z" />
    </svg>
  );
}
