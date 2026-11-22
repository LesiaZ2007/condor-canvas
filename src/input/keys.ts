/** Tracks the Shift key for constrained drags (square shapes, 15° rotation). */
let shift = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => { if (e.key === "Shift") shift = true; });
  window.addEventListener("keyup", (e) => { if (e.key === "Shift") shift = false; });
  window.addEventListener("blur", () => { shift = false; });
}
export const isShiftHeld = () => shift;
