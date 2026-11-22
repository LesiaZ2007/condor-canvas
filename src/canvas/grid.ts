/** The board's paper: dots, squares, graph paper (heavier line every 5 squares), lined (ruled) or blank. */
export type GridStyle = "dots" | "lines" | "graph" | "ruled" | "none";

export const PAPERS: [GridStyle, string][] = [["dots", "Dots"], ["lines", "Squares"], ["graph", "Graph"], ["ruled", "Lined"], ["none", "Blank"]];

const CELL = 22;
const RULE = 32;

/** CSS background-size for the paper's layers at this zoom (layers are defined in globals.css). */
export function gridSize(style: GridStyle, zoom: number): string {
  const g = `${CELL * zoom}px ${CELL * zoom}px`;
  if (style === "lines") return `${g}, ${g}`;
  if (style === "ruled") return `${RULE * zoom}px ${RULE * zoom}px`;
  if (style === "graph") { const big = `${CELL * 5 * zoom}px ${CELL * 5 * zoom}px`; return `${big}, ${big}, ${g}, ${g}`; }
  return g;
}
