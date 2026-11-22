/** Corner points for polygon shapes, in a w × h box. */
export function shapePoints(kind: "triangle" | "diamond" | "hexagon" | "star", w: number, h: number): [number, number][] {
  switch (kind) {
    case "triangle": return [[w / 2, 0], [w, h], [0, h]];
    case "diamond": return [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]];
    case "hexagon": return [[w * 0.25, 0], [w * 0.75, 0], [w, h / 2], [w * 0.75, h], [w * 0.25, h], [0, h / 2]];
    case "star": {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.42 : 1;
        pts.push([w / 2 + Math.cos(a) * (w / 2) * r, h / 2 + Math.sin(a) * (h / 2) * r]);
      }
      // the star's lowest points sit a little above the box; stretch to fill it
      const minY = Math.min(...pts.map((p) => p[1])), maxY = Math.max(...pts.map((p) => p[1]));
      return pts.map(([x, y]) => [x, ((y - minY) / (maxY - minY)) * h]);
    }
  }
}

/** Speech bubble: rounded body with a tail at the bottom left. */
export function bubblePath(w: number, h: number): string {
  const r = Math.min(16, w / 4, h / 4), b = h * 0.8;
  return `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${b - r} Q ${w} ${b} ${w - r} ${b} H ${w * 0.32} L ${w * 0.14} ${h} L ${w * 0.2} ${b} H ${r} Q 0 ${b} 0 ${b - r} V ${r} Q 0 0 ${r} 0 Z`;
}
