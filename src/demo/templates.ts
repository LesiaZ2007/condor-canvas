import { apply, boardStore, setActiveTab, type Op } from "@/store/boardStore";
import { newId } from "@/model/ids";
import type { Board, FrameItem, Item, ShapeItem, StickyItem, Tab, TextBlock, TextItem, ThemeId } from "@/model/types";

export interface BoardTemplate {
  id: string;
  name: string;
  tagline: string;
  themeId: ThemeId;
  grid: "dots" | "lines" | "graph" | "ruled";
  badge: string;
  tabNames: string[];
  create: (now?: number) => { board: Board; tabs: Tab[]; items: Item[]; activeTabId: string };
}

function headingBlock(text: string): TextBlock {
  return { type: "h", spans: [{ text }] };
}

function bulletBlock(text: string): TextBlock {
  return { type: "li", spans: [{ text }] };
}

function makeText(tabId: string, x: number, y: number, w: number, doc: TextBlock[], now: number, z: number, bg?: string): TextItem {
  return { id: newId(), tabId, kind: "text", x, y, w, h: 120, z, rot: 0, updatedAt: now, doc, size: 15, ...(bg ? { bg } : {}) };
}

function makeSticky(tabId: string, x: number, y: number, w: number, h: number, text: string, color: string, rot: number, now: number, z: number): StickyItem {
  return { id: newId(), tabId, kind: "sticky", x, y, w, h, z, rot, updatedAt: now, text, color, font: "hand" };
}

function makeFrame(tabId: string, x: number, y: number, w: number, h: number, name: string, color: string | undefined, now: number, z: number): FrameItem {
  return { id: newId(), tabId, kind: "frame", x, y, w, h, z, rot: 0, updatedAt: now, name, ...(color ? { color } : {}) };
}

function makeShape(tabId: string, x: number, y: number, w: number, h: number, shape: ShapeItem["shape"], stroke: string, fill: string | null, now: number, z: number): ShapeItem {
  return { id: newId(), tabId, kind: "shape", x, y, w, h, z, rot: 0, updatedAt: now, shape, stroke, fill, strokeWidth: 2 };
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: "blank-studio",
    name: "Studio Desk",
    tagline: "Warm cream dot paper with tabs and subtle card tilt.",
    themeId: "studio",
    grid: "dots",
    badge: "Default",
    tabNames: ["Main"],
    create(now = Date.now()) {
      const boardId = newId();
      const tabId = newId();
      const board: Board = { id: boardId, name: "Untitled desk", themeId: "studio", grid: "dots", tabOrder: [tabId], createdAt: now, updatedAt: now };
      const tab: Tab = { id: tabId, boardId, name: "Main", camera: { x: -160, y: -100, zoom: 1 } };
      return { board, tabs: [tab], items: [], activeTabId: tabId };
    },
  },
  {
    id: "moodboard",
    name: "Project Moodboard",
    tagline: "Clean light canvas split into References, Palette, and Open Notes.",
    themeId: "clean",
    grid: "dots",
    badge: "3 areas",
    tabNames: ["Board", "Archive"],
    create(now = Date.now()) {
      const boardId = newId();
      const t1 = newId();
      const t2 = newId();
      const board: Board = { id: boardId, name: "Project Moodboard", themeId: "clean", grid: "dots", tabOrder: [t1, t2], createdAt: now, updatedAt: now };
      const tabs: Tab[] = [
        { id: t1, boardId, name: "Board", camera: { x: 40, y: 40, zoom: 0.9 } },
        { id: t2, boardId, name: "Archive", camera: { x: -120, y: -80, zoom: 1 } },
      ];
      const items: Item[] = [
        makeFrame(t1, 80, 80, 420, 360, "References", "#cfe0f2", now, 0),
        makeFrame(t1, 540, 80, 360, 360, "Visual Notes", "#cfe6d4", now, 1),
        makeText(t1, 108, 128, 360, [headingBlock("Direction & feel"), bulletBlock("Drop inspiration screenshots here"), bulletBlock("Paste web links straight from clipboard")], now, 2),
        makeSticky(t1, 568, 130, 210, 175, "Keep contrast crisp and typography warm", "#f3e3b5", 0, now, 3),
        makeShape(t1, 568, 330, 90, 64, "round", "#4a63d0", "#cfe0f2", now, 4),
        makeShape(t1, 676, 330, 90, 64, "round", "#2f6b4f", "#cfe6d4", now, 5),
      ];
      return { board, tabs, items, activeTabId: t1 };
    },
  },
  {
    id: "lecture-notes",
    name: "Reading & Lecture Sheet",
    tagline: "Ruled notebook paper ready for definitions, questions, and takeaways.",
    themeId: "studio",
    grid: "ruled",
    badge: "Ruled",
    tabNames: ["Notes", "Summary"],
    create(now = Date.now()) {
      const boardId = newId();
      const t1 = newId();
      const t2 = newId();
      const board: Board = { id: boardId, name: "Lecture Notes", themeId: "studio", grid: "ruled", tabOrder: [t1, t2], createdAt: now, updatedAt: now };
      const tabs: Tab[] = [
        { id: t1, boardId, name: "Notes", camera: { x: 40, y: 40, zoom: 1 } },
        { id: t2, boardId, name: "Summary", camera: { x: -120, y: -80, zoom: 1 } },
      ];
      const items: Item[] = [
        makeText(t1, 100, 96, 460, [
          headingBlock("Topic · Week 1"),
          bulletBlock("Core question: why does this system behave this way?"),
          bulletBlock("Key examples & edge cases to revisit"),
          bulletBlock("Paste a PDF or sketch diagrams alongside"),
        ], now, 0, "#ffffff"),
        makeSticky(t1, 600, 104, 215, 185, "Ask about proof assumption in Thursday's section", "#f4cdbd", 1.8, now, 1),
      ];
      return { board, tabs, items, activeTabId: t1 };
    },
  },
  {
    id: "drafting-grid",
    name: "Drafting Blueprint",
    tagline: "Dark slate graph paper tuned for systems sketches and diagrams.",
    themeId: "dusk",
    grid: "graph",
    badge: "Dark",
    tabNames: ["Architecture", "Open Questions"],
    create(now = Date.now()) {
      const boardId = newId();
      const t1 = newId();
      const t2 = newId();
      const board: Board = { id: boardId, name: "System Sketch", themeId: "dusk", grid: "graph", tabOrder: [t1, t2], createdAt: now, updatedAt: now };
      const tabs: Tab[] = [
        { id: t1, boardId, name: "Architecture", camera: { x: 40, y: 40, zoom: 0.92 } },
        { id: t2, boardId, name: "Open Questions", camera: { x: -120, y: -80, zoom: 1 } },
      ];
      const items: Item[] = [
        makeFrame(t1, 80, 90, 460, 320, "Pipeline", "#4fb3e0", now, 0),
        makeShape(t1, 120, 160, 150, 90, "round", "#93deff", null, now, 1),
        makeShape(t1, 330, 160, 160, 90, "diamond", "#f1cf7f", null, now, 2),
        makeSticky(t1, 580, 110, 210, 180, "Sketch boxes with Shape tool (R) and connect with Arrows (A)", "#f1cf7f", 0, now, 3),
      ];
      return { board, tabs, items, activeTabId: t1 };
    },
  },
];

/** Instantiate a starter template in boardStore and switch activeTabId to it. */
export function createBoardFromTemplate(templateId: string, now = Date.now()): Board {
  const tpl = BOARD_TEMPLATES.find((t) => t.id === templateId) ?? BOARD_TEMPLATES[0];
  const { board, tabs, items, activeTabId } = tpl.create(now);
  const ops: Op[] = [
    { t: "putBoard", board },
    ...tabs.map((tab): Op => ({ t: "putTab", tab })),
    ...items.map((item): Op => ({ t: "put", item })),
  ];
  apply(ops, { undoable: false });
  setActiveTab(activeTabId);
  return boardStore.getState().boards[board.id];
}
