export type Vec = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

/** x,y is the world point shown at the screen origin. */
export type Camera = { x: number; y: number; zoom: number };

export type ThemeId = "studio" | "clean" | "dusk";

export type ItemBase = {
  id: string;
  tabId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  rot: number;
  updatedAt: number;
};

export type TextSpan = { text: string; bold?: boolean };
export type TextBlock = { type: "h" | "p" | "li"; spans: TextSpan[] };

export type Endpoint = { itemId: string } | { point: Vec };

/** points: world x, world y, pressure */
export type Stroke = {
  id: string;
  points: [number, number, number][];
  color: string;
  size: number;
  highlighter: boolean;
  /** highlighter only: 0.35 soft, 0.6 strong */
  opacity?: number;
};

export type ImageItem = ItemBase & { kind: "image"; blobKey: string; naturalW: number; naturalH: number };
export type TextItem = ItemBase & { kind: "text"; doc: TextBlock[] };
export type StickyItem = ItemBase & { kind: "sticky"; text: string; color?: string; font?: "hand" | "type" };
export type ShapeItem = ItemBase & {
  kind: "shape";
  shape: "rect" | "ellipse" | "line";
  stroke: string;
  fill: string | null;
  /** lines only: runs top-right → bottom-left instead of top-left → bottom-right */
  flip?: boolean;
};
export type ArrowItem = ItemBase & { kind: "arrow"; from: Endpoint; to: Endpoint; stroke: string };
export type InkChunk = ItemBase & { kind: "ink"; strokes: Stroke[] };

/** Phase 1: url only. Phase 2 fills title/description/snapshot. */
export type LinkItem = ItemBase & { kind: "link"; url: string; title?: string; site?: string; snapshotKey?: string };

export type Item = ImageItem | TextItem | StickyItem | ShapeItem | ArrowItem | InkChunk | LinkItem;
export type ItemKind = Item["kind"];

export type Board = {
  id: string;
  name: string;
  themeId: ThemeId;
  tabOrder: string[];
  createdAt: number;
  updatedAt: number;
};

export type Tab = { id: string; boardId: string; name: string; camera: Camera };
