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

/** Line-art soaring Andean condor mark matching the Lastivka field guide style. Drawn in the text colour. */
export function CondorMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M29.4 31.8C25.2 30.8 19 30.6 13.6 31.4c-1.8.3-3-.1-3.8-.8l3-1.4c-2.6-.3-5.2-.9-7-1.8l4.1-1.6c-2.6-.7-4.5-1.5-5.6-2.4 5.2-2.7 11.4-4 17.6-3.7 3.6.2 6 1.2 7.2 1.8.3-2.6 1.2-5 2.9-6.2 1.7 1.2 2.6 3.6 2.9 6.2 1.2-.6 3.6-1.6 7.2-1.8 6.2-.3 12.4 1 17.6 3.7-1.1.9-3 1.7-5.6 2.4l4.1 1.6c-1.8.9-4.4 1.5-7 1.8l3 1.4c-.8.7-2 1.1-3.8.8-5.4-.8-11.6-.6-15.8.4" />
      <path d="M29.4 31.8c-.9 4.5-2.6 10.6-4.1 14.5 2.2 1.2 4.5 1.8 6.7 1.8s4.5-.6 6.7-1.8c-1.5-3.9-3.2-10-4.1-14.5" />
      <path d="M28.2 42.4c1.3-.4 2.8-1.1 3.8-2 1 .9 2.5 1.6 3.8 2" />
    </svg>
  );
}
