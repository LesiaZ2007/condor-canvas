export type WheelLike = { deltaX: number; deltaY: number; deltaMode: number; ctrlKey: boolean; shiftKey: boolean };
export type WheelResult = { pan: { dx: number; dy: number } } | { zoom: number };

/**
 * Ctrl+wheel (also a trackpad pinch) zooms; a mouse wheel notch (line mode, or a large whole-number
 * step with no sideways movement) zooms; trackpad two-finger scroll pans; Shift+wheel pans sideways.
 */
export function wheelAction(e: WheelLike): WheelResult {
  if (e.shiftKey && !e.ctrlKey) return { pan: { dx: e.deltaX || e.deltaY, dy: 0 } };
  if (e.ctrlKey) return { zoom: Math.exp(-e.deltaY * 0.01) };
  const mouseNotch = e.deltaMode === 1 || (e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50);
  if (mouseNotch) {
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    return { zoom: Math.exp(-dy * 0.0015) };
  }
  return { pan: { dx: e.deltaX, dy: e.deltaY } };
}
