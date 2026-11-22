/**
 * Item layers can be in-between numbers (a highlight slipped under writing gets e.g. 4.5), but CSS
 * z-index must be a whole number. Draw items by rank instead: 1, 2, 3… in layer order.
 */
export function stackOrder(items: { id: string; z: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  [...items].sort((a, b) => a.z - b.z).forEach((it, i) => { out[it.id] = i + 1; });
  return out;
}
