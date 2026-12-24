// What your people can see (bible 14.1), as one picture the size of the screen: round the wall where the lookout stands,
// and round the one in front of a group. It falls away in a few hard steps, never a blur; where two rounds meet, the
// brighter one shows. From far above, the streets a group has just come through stay half lit behind them.
import { eachPixel, type P } from "./thread";

export interface Round {
  x: number;
  y: number;
  r: number;
}
export interface Trail {
  line: readonly P[];
  r: number;
}
const FULL = 255, HALF = 158, FAINT = 77, TRAIL = 84;
const alpha = (a: number) => (a << 24) >>> 0;

/** Fill in how much of each pixel shows, from none (0) to all (255 in its top byte). `edge` = how wide each step is. */
export function sightOver(px: Uint32Array, w: number, h: number, rounds: readonly Round[], edge: number, trail: Trail | null) {
  px.fill(0);
  const disc = (cx: number, cy: number, size: number, v: number) => {
    const r = Math.floor(size) + 0.5; // half a pixel over, so it never comes to a point
    for (let y = Math.max(0, Math.ceil(cy - r)), end = Math.min(h - 1, Math.floor(cy + r)); y <= end; y++) {
      const half = Math.sqrt(r * r - (y - cy) ** 2), a = Math.max(0, Math.ceil(cx - half)), b = Math.min(w, Math.floor(cx + half) + 1);
      if (b > a) px.fill(v, y * w + a, y * w + b);
    }
  };
  // the faintest first, so the brightest is what's left
  if (trail)
    for (const [more, v] of [[2 * edge, TRAIL >> 1], [0, TRAIL]] as const) {
      let next = 0;
      eachPixel(trail.line, (x, y, d) => {
        if (d < next) return;
        next = d + trail.r / 3;
        disc(x, y, trail.r + more, alpha(v));
      });
    }
  for (const [more, v] of [[2 * edge, FAINT], [edge, HALF], [0, FULL]] as const) for (const { x, y, r } of rounds) disc(x, y, r + more, alpha(v));
}
