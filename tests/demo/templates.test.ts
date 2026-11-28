import { beforeEach, describe, expect, it } from "vitest";
import { boardStore, resetStore } from "@/store/boardStore";
import { BOARD_TEMPLATES, createBoardFromTemplate } from "@/demo/templates";

describe("board starter templates", () => {
  beforeEach(() => resetStore());

  it("instantiates every starter template with valid tabs and items", () => {
    for (const tpl of BOARD_TEMPLATES) {
      resetStore();
      const created = createBoardFromTemplate(tpl.id, 1_700_000_000_000);
      const state = boardStore.getState();
      expect(state.boards[created.id]?.themeId).toBe(tpl.themeId);
      expect(created.tabOrder.length).toBeGreaterThanOrEqual(1);
      expect(state.activeTabId).toBe(created.tabOrder[0]);
      for (const tabId of created.tabOrder) {
        expect(state.tabs[tabId]?.boardId).toBe(created.id);
      }
    }
  });
});
