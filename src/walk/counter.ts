// The stand-in for a person until people on the map are designed: a gold counter on the ground, like a
// board-game piece, with a shadow (gold = people). Drawn in art pixels from the palette; its shadow is the ground
// under it one step darker, the same as every shadow on the map. Also the gold pointer at the screen's edge that
// shows which way they are when they're off screen, and the dots of the route.
import { col, darker } from "../map/palette";

export interface Pixels {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** 32-bit RGBA, 0 where nothing is drawn */
  px: Uint32Array;
}

const GOLD = [0, 1, 2, 3, 4].map((i) => col(`gold:${i}`));
export const DOT = GOLD[2];

/** The counter's size at each level, in art pixels: its radius and how thick it stands. */
const SIZE: Record<1 | 2, { r: number; t: number; detail: boolean }> = {
  1: { r: 11, t: 5, detail: true }, // about 1.4 m across at the building view
  2: { r: 3, t: 2, detail: false }, // 7 pixels across at the street view
};

const inDisc = (i: number, j: number, r: number) => i * i + j * j <= r * r + r;

/**
 * The counter standing at art pixel (cx, cy) of the given level, as a small box of pixels. ground(x, y) gives the
 * map's own pixel there, for the shadow.
 */
export function counterPixels(level: 1 | 2, cx: number, cy: number, ground: (x: number, y: number) => number): Pixels {
  const { r, t, detail } = SIZE[level];
  const sx = Math.ceil(t / 2) + 1, sy = t + 1; // the shadow falls down and to the right, like the buildings'
  const x0 = cx - r - 1, y0 = cy - r - t - 1, w = 2 * r + sx + 3, h = 2 * r + t + sy + 3;
  const px = new Uint32Array(w * h);
  const top = (i: number, j: number) => inDisc(i, j + t, r);
  const band = (i: number, j: number) => {
    for (let l = 0; l <= t; l++) if (inDisc(i, j + l, r)) return true;
    return false;
  };
  const shadow = (i: number, j: number) => {
    const n = Math.max(sx, sy);
    for (let k = 0; k <= n; k++) if (inDisc(i - Math.round((sx * k) / n), j - Math.round((sy * k) / n), r)) return true;
    return false;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = x0 + x - cx, j = y0 + y - cy;
      let c = 0;
      if (top(i, j)) c = detail && !top(i - 1, j - 1) ? GOLD[4] : GOLD[3];
      else if (band(i, j)) c = detail && !band(i, j + 1) ? GOLD[0] : GOLD[1];
      else if (shadow(i, j)) c = darker(ground(x0 + x, y0 + y));
      px[y * w + x] = c;
    }
  return { x0, y0, w, h, px };
}

/** The pointer at the screen's edge: a gold disc with a tip pointing the way, outlined in dark gold. */
export function pointerPixels(angle: number): Pixels {
  const R = 4, TIP = 8, half = TIP + 2;
  const w = 2 * half + 1, h = w;
  const fill = (i: number, j: number) => {
    if (inDisc(i, j, R)) return true;
    const along = i * Math.cos(angle) + j * Math.sin(angle), across = Math.abs(-i * Math.sin(angle) + j * Math.cos(angle));
    return along >= 0 && along <= TIP && across <= (TIP - along) * 0.55;
  };
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = x - half, j = y - half;
      if (fill(i, j)) px[y * w + x] = GOLD[3];
      else if (fill(i - 1, j) || fill(i + 1, j) || fill(i, j - 1) || fill(i, j + 1)) px[y * w + x] = GOLD[0];
    }
  return { x0: -half, y0: -half, w, h, px };
}
