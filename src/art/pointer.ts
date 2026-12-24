// The pointer at the edge of the screen that shows which way your people are when you've looked away from them: a gold
// disc with a tip pointing the way, outlined in dark gold (gold = people).
import { col } from "../map/palette";
import { blank, type Pixels } from "./pixels";

const inDisc = (i: number, j: number, r: number) => i * i + j * j <= r * r + r;

/** Its middle is the middle pixel of the picture. */
export function pointerPixels(angle: number): Pixels {
  const R = 4, TIP = 8, half = TIP + 2, p = blank(2 * half + 1, 2 * half + 1);
  const fill = (i: number, j: number) => {
    if (inDisc(i, j, R)) return true;
    const along = i * Math.cos(angle) + j * Math.sin(angle), across = Math.abs(-i * Math.sin(angle) + j * Math.cos(angle));
    return along >= 0 && along <= TIP && across <= (TIP - along) * 0.55;
  };
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = x - half, j = y - half;
      if (fill(i, j)) p.px[y * p.w + x] = col("gold:3");
      else if (fill(i - 1, j) || fill(i + 1, j) || fill(i, j - 1) || fill(i, j + 1)) p.px[y * p.w + x] = col("gold:0");
    }
  return p;
}
