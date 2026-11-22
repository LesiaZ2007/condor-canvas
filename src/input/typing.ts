/** True when keyboard/clipboard events belong to a text field or an editable note (any contentEditable mode). */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el.closest?.("[contenteditable]:not([contenteditable='false'])")) return true;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !["checkbox", "radio", "range", "button", "color", "file", "submit"].includes(el.type);
  return false;
}
