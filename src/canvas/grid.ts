/** The board's paper: dots, squares, graph paper (heavier line every 5 squares), lined (ruled) or blank. */
export type GridStyle = "dots" | "lines" | "graph" | "ruled" | "none";

export const PAPERS: [GridStyle, string][] = [["dots", "Dots"], ["lines", "Squares"], ["graph", "Graph"], ["ruled", "Lined"], ["none", "Blank"]];

const CELL = 22;
const RULE = 32;

/** One full repeat of the paper's pattern, in board units (graph paper repeats every five squares). */
export const gridPeriod = (style: GridStyle): number => (style === "graph" ? CELL * 5 : style === "ruled" ? RULE : CELL);

/**
 * Where the paper layer sits for this camera: the pattern slid by the camera, but by less than one
 * repeat (in (-period, 0]), so a layer one repeat bigger than the screen always covers it, and moving
 * it is only a transform — panning never repaints the paper.
 */
export function paperOffset(camX: number, zoom: number, periodPx: number): number {
  let o = (-camX * zoom) % periodPx;
  if (o > 0) o -= periodPx;
  return o;
}

/** CSS background-size for the paper's layers at this zoom (layers are defined in globals.css). */
export function gridSize(style: GridStyle, zoom: number): string {
  const g = `${CELL * zoom}px ${CELL * zoom}px`;
  if (style === "lines") return `${g}, ${g}`;
  if (style === "ruled") return `${RULE * zoom}px ${RULE * zoom}px`;
  if (style === "graph") { const big = `${CELL * 5 * zoom}px ${CELL * 5 * zoom}px`; return `${big}, ${big}, ${g}, ${g}`; }
  return g;
}
