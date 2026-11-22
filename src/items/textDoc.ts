import type { TextBlock, TextSpan } from "@/model/types";

type Line = { type: TextBlock["type"]; spans: TextSpan[] };
type Marks = { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean };
const MARKS = ["bold", "italic", "underline", "strike"] as const;

const withMarks = (text: string, m: Marks): TextSpan => {
  const s: TextSpan = { text };
  for (const k of MARKS) if (m[k]) s[k] = true;
  return s;
};
const sameMarks = (a: TextSpan, b: TextSpan) => MARKS.every((k) => !!a[k] === !!b[k]);

const BLOCK = new Set(["DIV", "P", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "UL", "OL"]);

/** Reads a contenteditable element into blocks; "# " and "- " at a line start become heading / list. */
export function parseEditable(root: HTMLElement): TextBlock[] {
  const lines: Line[] = [];
  let cur: Line = { type: "p", spans: [] };
  const flush = () => { lines.push(cur); cur = { type: "p", spans: [] }; };

  const inline = (n: Node, m: Marks) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const text = (n.textContent ?? "").replace(/ /g, " ");
      if (text) cur.spans.push(withMarks(text, m));
      return;
    }
    if (!(n instanceof HTMLElement)) return;
    if (n.tagName === "BR") { flush(); return; }
    if (BLOCK.has(n.tagName)) { block(n); return; }
    const t = n.tagName;
    const deco = n.style.textDecorationLine || n.style.textDecoration || "";
    const next: Marks = {
      bold: m.bold || t === "B" || t === "STRONG" || Number(n.style.fontWeight) >= 600 || n.style.fontWeight === "bold",
      italic: m.italic || t === "I" || t === "EM" || n.style.fontStyle === "italic",
      underline: m.underline || t === "U" || deco.includes("underline"),
      strike: m.strike || t === "S" || t === "STRIKE" || t === "DEL" || deco.includes("line-through"),
    };
    n.childNodes.forEach((c) => inline(c, next));
  };

  const block = (n: HTMLElement) => {
    if (n.tagName === "UL" || n.tagName === "OL") { n.childNodes.forEach((c) => (c instanceof HTMLElement ? block(c) : inline(c, {}))); return; }
    if (cur.spans.length) flush();
    cur.type = /^H\d$/.test(n.tagName) ? "h" : n.tagName === "LI" ? "li" : "p";
    const type = cur.type;
    n.childNodes.forEach((c) => inline(c, {}));
    if (cur.spans.length || cur.type === type) flush();
  };

  root.childNodes.forEach((c) => inline(c, {}));
  if (cur.spans.length) flush();

  return lines.map(normalize).filter((b) => b.spans.length > 0);
}

function normalize(line: Line): TextBlock {
  let { type } = line;
  const spans: TextSpan[] = [];
  for (const s of line.spans) {
    const last = spans[spans.length - 1];
    if (last && sameMarks(last, s)) last.text += s.text;
    else spans.push({ ...s });
  }
  if (type === "p" && spans[0]) {
    const m = /^(#{1,3}|[-*•])\s+/.exec(spans[0].text);
    if (m) { type = m[1].startsWith("#") ? "h" : "li"; spans[0] = { ...spans[0], text: spans[0].text.slice(m[0].length) }; }
  }
  return { type, spans: spans.filter((s) => s.text.length > 0) };
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const spansHtml = (spans: TextSpan[]) => spans.map((s) => {
  let h = esc(s.text);
  if (s.strike) h = `<s>${h}</s>`;
  if (s.underline) h = `<u>${h}</u>`;
  if (s.italic) h = `<i>${h}</i>`;
  if (s.bold) h = `<b>${h}</b>`;
  return h;
}).join("");

export function blocksToHtml(blocks: TextBlock[]): string {
  let html = "";
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === "li") {
      html += "<ul>";
      while (i < blocks.length && blocks[i].type === "li") html += `<li>${spansHtml(blocks[i++].spans)}</li>`;
      html += "</ul>";
      i--;
    } else html += b.type === "h" ? `<h3>${spansHtml(b.spans)}</h3>` : `<p>${spansHtml(b.spans)}</p>`;
  }
  return html;
}

export const plainOf = (blocks: TextBlock[]) => blocks.map((b) => b.spans.map((s) => s.text).join("")).join("\n");

/** Sets (or clears) a mark on every span of a document. */
export function markAll(blocks: TextBlock[], mark: Partial<Record<(typeof MARKS)[number], boolean>>): TextBlock[] {
  return blocks.map((b) => ({
    ...b,
    spans: b.spans.map((s) => {
      const n = { ...s };
      for (const k of MARKS) if (mark[k] !== undefined) { if (mark[k]) n[k] = true; else delete n[k]; }
      return n;
    }),
  }));
}
