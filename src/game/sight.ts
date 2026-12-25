// What shows and how brightly, as pictures the size of the screen to cut other pictures out with: everywhere your people
// can see, and after dark everywhere a light falls. Both fall away in a few hard steps, never a blur.
import { eachPixel, type P } from "../street/thread";

export interface Round {
  x: number;
  y: number;
  r: number;
}
const FULL = 255, HALF = 158, FAINT = 77, TRAIL = 84;
const alpha = (a: number) => (a << 24) >>> 0;

function disc(px: Uint32Array, w: number, h: number, cx: number, cy: number, size: number, v: number, flat = 1) {
  const r = Math.floor(size) + 0.5; // half a pixel over, so it never comes to a point
  for (let y = Math.max(0, Math.ceil(cy - r / flat)), end = Math.min(h - 1, Math.floor(cy + r / flat)); y <= end; y++) {
    const half = Math.sqrt(Math.max(0, r * r - ((y - cy) * flat) ** 2)), a = Math.max(0, Math.ceil(cx - half)), b = Math.min(w, Math.floor(cx + half) + 1);
    if (b > a) px.fill(v, y * w + a, y * w + b);
  }
}
/** Round the wall and round every group; and, from far above, the streets each has just come through, half lit. */
export function sightOver(px: Uint32Array, w: number, h: number, rounds: readonly Round[], edge: number, trails: readonly P[][], wide: number) {
  px.fill(0);
  for (const [more, v] of [[2 * edge, TRAIL >> 1], [0, TRAIL]] as const)
    for (const line of trails) {
      let next = 0;
      eachPixel(line, (x, y, d) => {
        if (d < next) return;
        next = d + wide / 3;
        disc(px, w, h, x, y, wide + more, alpha(v));
      });
    }
  for (const [more, v] of [[2 * edge, FAINT], [edge, HALF], [0, FULL]] as const) for (const { x, y, r } of rounds) disc(px, w, h, x, y, r + more, alpha(v));
}
/** Pools of light: bright in the middle, then half, then barely. */
export function poolsOver(px: Uint32Array, w: number, h: number, lights: readonly Round[]) {
  px.fill(0);
  for (const [part, v] of [[1, FAINT], [0.75, HALF], [0.45, FULL]] as const) for (const { x, y, r } of lights) disc(px, w, h, x, y, r * part, alpha(v), 1.15);
}
