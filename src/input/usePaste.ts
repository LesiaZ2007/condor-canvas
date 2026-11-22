"use client";
import { useEffect, type RefObject } from "react";
import type { InkChunk, Item, Vec } from "@/model/types";
import { newId } from "@/model/ids";
import { apply, boardStore } from "@/store/boardStore";
import { addImages, browserDeps } from "@/items/images";
import { PDF_PAGE_W, renderPdf } from "@/items/pdf";
import { putImageBlob } from "@/items/blobs";
import { chunkBounds } from "@/ink/chunker";
import { setTool } from "@/canvas/tools";
import { placementPoint } from "@/canvas/view";
import { clearSelection, isEmpty, selStore } from "@/select/selectTool";
import { deleteSelection, type Selection } from "@/select/selection";
import { classifyClipboard, copyItems, pasteInternal, placeLinksAndText, type ClipboardInput } from "./paste";
import { isTyping } from "./typing";
import { enrichLink } from "@/items/linkPreview";
import { linkDeps } from "@/items/linkPreviewDeps";
import { showToast } from "@/ui/Toast";
import { reportSaveError } from "@/persist/autosave";

const typing = isTyping;

function filesOf(dt: DataTransfer | null): Blob[] {
  if (!dt) return [];
  const out: Blob[] = [...dt.files];
  if (!out.length) for (const it of dt.items) if (it.kind === "file") { const f = it.getAsFile(); if (f) out.push(f); }
  return out;
}

/** Each PDF becomes a column of page pictures to write on; several PDFs sit side by side. */
async function addPdfs(tabId: string, files: Blob[], at: Vec): Promise<string[]> {
  const added: string[] = [];
  let x = at.x;
  for (const file of files) {
    showToast("Opening the PDF…");
    try {
      const { pages, total } = await renderPdf(file, (done, of) => { if (of > 1) showToast(`Opening the PDF… page ${done} of ${of}`); });
      const r = await addImages(tabId, pages, { x, y: at.y }, browserDeps(putImageBlob), { column: true, width: PDF_PAGE_W });
      added.push(...r.ids);
      if (r.storageFull) reportSaveError();
      showToast(total > pages.length ? `Added the first ${pages.length} of ${total} pages.` : `Added ${pages.length === 1 ? "the page" : `${pages.length} pages`}. Write on them with the pen.`);
      x += PDF_PAGE_W + 60;
    } catch {
      showToast("Couldn’t open that PDF. It may be damaged or password-protected.");
    }
  }
  return added;
}

/** Runs a paste or drop: images, links, text, or our own copied items. Selects what was added. */
export async function ingest(tabId: string, input: ClipboardInput, at: Vec): Promise<void> {
  const actions = classifyClipboard(input);
  const added: string[] = [];
  for (const a of actions) {
    if (a.kind === "images") {
      const r = await addImages(tabId, a.files, at, browserDeps(putImageBlob));
      added.push(...r.ids);
      if (r.failed) showToast(r.failed === 1 ? "Couldn’t read that image. This format isn’t supported yet." : `Couldn’t read ${r.failed} of the images. That format isn’t supported yet.`);
      if (r.storageFull) reportSaveError();
    }
    if (a.kind === "internal") added.push(...pasteInternal(a.token, tabId, null));
    if (a.kind === "pdf") added.push(...await addPdfs(tabId, a.files, at));
  }
  const rest = actions.filter((a) => a.kind === "link" || a.kind === "text");
  if (rest.length) {
    const ids = placeLinksAndText(tabId, rest, at);
    added.push(...ids);
    for (const id of ids) void enrichLink(id, linkDeps);
  }
  if (added.length) { setTool("select"); selStore.setState({ sel: { itemIds: added, strokeRefs: [] } }); }
}

/** Selected items as copyable items; selected strokes become one ink chunk. */
function selectedItems(sel: Selection): Item[] {
  const items = boardStore.getState().items;
  const out: Item[] = sel.itemIds.map((id) => items[id]).filter(Boolean);
  const strokes = sel.strokeRefs.flatMap((r) => (items[r.chunkId] as InkChunk | undefined)?.strokes.filter((s) => s.id === r.strokeId) ?? []);
  if (strokes.length) {
    const first = items[sel.strokeRefs[0].chunkId] as InkChunk;
    out.push({ ...first, id: newId(), strokes, ...chunkBounds(strokes) });
  }
  return out;
}

function summary(items: Item[]): string {
  return items.map((i) => (i.kind === "text" ? i.doc.map((b) => b.spans.map((s) => s.text).join("")).join("\n")
    : i.kind === "sticky" ? i.text : i.kind === "link" ? i.url : "")).filter(Boolean).join("\n\n");
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Copy (or cut) the selection to the system clipboard — used by the menu, where there is no copy event. */
export async function copySelection(cut: boolean): Promise<void> {
  const sel = selStore.getState().sel;
  if (isEmpty(sel)) return;
  const items = selectedItems(sel);
  const token = copyItems(items);
  const text = summary(items);
  try {
    await navigator.clipboard.write([new ClipboardItem({
      "text/plain": new Blob([text], { type: "text/plain" }),
      "text/html": new Blob([`<div data-puffin="${token}">${esc(text)}</div>`], { type: "text/html" }),
    })]);
  } catch { /* clipboard blocked: the in-app copy still works via the menu's Paste */ lastToken = token; }
  lastToken = token;
  if (cut) { apply(deleteSelection(sel, boardStore.getState().items)); clearSelection(); }
}
let lastToken: string | null = null;

export function duplicateSelection(tabId: string): void {
  const sel = selStore.getState().sel;
  if (isEmpty(sel)) return;
  const ids = pasteInternal(copyItems(selectedItems(sel)), tabId, null);
  if (ids.length) selStore.setState({ sel: { itemIds: ids, strokeRefs: [] } });
}

/** Paste from the menu: reads the system clipboard (images, html, text), falling back to the last in-app copy. */
export async function pasteFromSystem(tabId: string, at: Vec): Promise<void> {
  try {
    const entries = await navigator.clipboard.read();
    const files: Blob[] = [];
    let text = "", html = "";
    for (const it of entries) {
      for (const type of it.types) {
        if (type.startsWith("image/")) files.push(await it.getType(type));
        else if (type === "text/html") html = await (await it.getType(type)).text();
        else if (type === "text/plain") text = await (await it.getType(type)).text();
      }
    }
    await ingest(tabId, { files, text, html }, at);
  } catch {
    if (lastToken) { const ids = pasteInternal(lastToken, tabId, at); if (ids.length) selStore.setState({ sel: { itemIds: ids, strokeRefs: [] } }); }
  }
}

export function usePasteAndDrop(tabId: string, el: RefObject<HTMLElement | null>, toWorld: (clientX: number, clientY: number) => Vec) {
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (typing(e.target)) return;
      const dt = e.clipboardData;
      if (!dt) return;
      e.preventDefault();
      void ingest(tabId, { files: filesOf(dt), text: dt.getData("text/plain"), html: dt.getData("text/html") }, placementPoint());
    };
    const onCopy = (e: ClipboardEvent, cut: boolean) => {
      if (typing(e.target)) return;
      const sel = selStore.getState().sel;
      if (isEmpty(sel) || !e.clipboardData) return;
      const items = selectedItems(sel);
      const token = copyItems(items);
      const text = summary(items);
      e.clipboardData.setData("text/plain", text);
      e.clipboardData.setData("text/html", `<div data-puffin="${token}">${esc(text)}</div>`);
      e.preventDefault();
      if (cut) { apply(deleteSelection(sel, boardStore.getState().items)); clearSelection(); }
    };
    const copy = (e: ClipboardEvent) => onCopy(e, false);
    const cut = (e: ClipboardEvent) => onCopy(e, true);
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateSelection(tabId); }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("paste", onPaste);
    document.addEventListener("copy", copy);
    document.addEventListener("cut", cut);

    const node = el.current;
    const over = (e: DragEvent) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"; };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const dt = e.dataTransfer;
      if (!dt) return;
      const uri = dt.getData("text/uri-list").split("\n").filter((l) => l && !l.startsWith("#")).join("\n");
      void ingest(tabId, { files: filesOf(dt), text: uri || dt.getData("text/plain"), html: dt.getData("text/html") }, toWorld(e.clientX, e.clientY));
    };
    node?.addEventListener("dragover", over);
    node?.addEventListener("drop", drop);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", cut);
      node?.removeEventListener("dragover", over);
      node?.removeEventListener("drop", drop);
    };
  }, [tabId, el, toWorld]);
}
