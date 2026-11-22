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

export type TextSpan = { text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean };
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
  /** pen only: fineliner (even), pen (pressure), brush (strong taper). Default pen. */
  nib?: Nib;
  /** set when shape recognition straightened this stroke: drawn crisp and even */
  snapped?: boolean;
};

export type ImageItem = ItemBase & { kind: "image"; blobKey: string; naturalW: number; naturalH: number; label?: string; labelStyle?: LabelStyle;
  frame?: "print" | "none" | "line" | "polaroid"; frameColor?: string; radius?: number;
  /** a detail cropped from another photo on the board */
  sourceId?: string;
  /** ruler lines and angles drawn on the photo (points are fractions of the photo) */
  measures?: Measure[];
  /** set by telling one ruler line its real length */
  scale?: { perPx: number; unit: string } };
export type Measure = { id: string; kind: "line"; a: Vec; b: Vec } | { id: string; kind: "angle"; a: Vec; v: Vec; b: Vec };
export type TextFont = "sans" | "serif" | "hand" | "mono" | "rounded" | "slab" | "elegant" | "print" | "typewriter";
export type LabelStyle = { font?: TextFont; size?: number; color?: string; pos?: "below" | "above" | "tag"; bg?: string };
export type TextItem = ItemBase & { kind: "text"; doc: TextBlock[]; font?: TextFont; size?: number; color?: string; bg?: string; align?: "left" | "center" | "right" };
export type Nib = "fine" | "pen" | "brush";
export type StickyItem = ItemBase & { kind: "sticky"; text: string; color?: string; font?: "hand" | "type" };
export type ShapeItem = ItemBase & {
  kind: "shape";
  shape: ShapeKind;
  strokeWidth?: number;
  dash?: boolean;
  stroke: string;
  fill: string | null;
  /** lines only: runs top-right → bottom-left instead of top-left → bottom-right */
  flip?: boolean;
};
export type ShapeKind = "rect" | "round" | "ellipse" | "line" | "triangle" | "diamond" | "hexagon" | "star" | "bubble";
export type ArrowItem = ItemBase & { kind: "arrow"; from: Endpoint; to: Endpoint; stroke: string };
export type InkChunk = ItemBase & { kind: "ink"; strokes: Stroke[] };

/** Phase 1: url only. Phase 2 fills title/description/snapshot. */
export type LinkItem = ItemBase & { kind: "link"; url: string; title?: string; site?: string; snapshotKey?: string; label?: string; labelStyle?: LabelStyle;
  description?: string; frameable?: boolean; fetchedAt?: number; previewTries?: number;
  /** video links: notes pinned to moments (seconds) */
  moments?: { id: string; t: number; text: string }[] };

/** A named area: a labelled frame behind content, used to organise and jump around a tab. */
export type FrameItem = ItemBase & { kind: "frame"; name: string; color?: string };

export type Item = ImageItem | TextItem | StickyItem | ShapeItem | ArrowItem | InkChunk | LinkItem | FrameItem;
export type ItemKind = Item["kind"];

export type Board = {
  id: string;
  name: string;
  themeId: ThemeId;
  tabOrder: string[];
  grid?: "dots" | "lines" | "graph" | "ruled" | "none";
  /** things shared or captured, waiting to be placed on a tab */
  inbox?: InboxEntry[];
  tilt?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type InboxEntry = { id: string; kind: "link" | "text" | "image"; url?: string; title?: string; note?: string; text?: string; blobKey?: string; at: number };

export type Tab = { id: string; boardId: string; name: string; camera: Camera };
