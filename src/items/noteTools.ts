import { registerTool, type ToolContext } from "@/canvas/tools";
import { itemsForTab } from "@/store/boardStore";
import type { PointerLike } from "@/input/pointerRouter";
import type { Vec } from "@/model/types";
import { beginEdit, consumeTapEndedEdit, editStore, newDraft } from "./textEditing";

export function noteAt(tabId: string, p: Vec) {
  const items = itemsForTab(tabId);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if ((it.kind === "text" || it.kind === "sticky") && p.x >= it.x && p.x <= it.x + it.w && p.y >= it.y && p.y <= it.y + it.h) return it;
  }
  return undefined;
}

function noteTool(kind: "text" | "sticky") {
  return {
    down(ctx: ToolContext, e: PointerLike) {
      if (consumeTapEndedEdit() || editStore.getState().editingId) return; // a tap outside first just ends the current edit
      const p = ctx.toWorld(e);
      const hit = noteAt(ctx.tabId, p);
      if (hit) { editStore.setState({ editingId: hit.id }); return; }
      const d = newDraft(kind, ctx.tabId, kind === "sticky" ? { x: p.x - 90, y: p.y - 90 } : { x: p.x, y: p.y - 14 });
      beginEdit(d);
    },
    move() {},
    up() {},
  };
}

registerTool("text", noteTool("text"));
registerTool("sticky", noteTool("sticky"));
