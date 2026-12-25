// The name of it, hung on the gold string across the map: four big numbers in the same recovered plastic as everything
// else, chipped where it's been dropped.
import { useMemo } from "react";
import { Art } from "../art/pixels";
import { col } from "../map/palette";
import { knot } from "../street/thread";
import { PixelArt } from "../ui/PixelArt";
import { useStage } from "./parts";
import { KNOT, STRING } from "./theme";

const W = 30, H = 44, T = 9;
/** Each number as boxes: x, y, wide, tall. */
const NUMBERS: Record<string, [number, number, number, number][]> = {
  "2": [[0, 0, W, T], [W - T, 0, T, 26], [0, 18, W, T], [0, 18, T, H - 18], [0, H - T, W, T], [0, 0, T, 14]],
  "1": [[10, 0, T + 1, H], [2, 0, 10, T], [2, H - T, W - 6, T]],
  "8": [[0, 0, W, T], [0, 18, W, T], [0, H - T, W, T], [0, 0, T, H], [W - T, 0, T, H]],
  "7": [[0, 0, W, T], [W - T, 0, T, 22], [W - T - 4, 18, T, 14], [W - T - 8, 28, T, H - 28], [0, 0, T, 13]],
};
/** Bits broken off, by hand: which number, where, how big. */
const CHIPS: [number, number, number, number, number][] = [[0, 0, 0, 3, 2], [0, 27, 0, 3, 1], [0, 0, 42, 2, 2], [1, 2, 0, 2, 3], [1, 24, 40, 2, 4], [2, 28, 0, 2, 3], [2, 0, 20, 1, 4], [2, 12, 43, 4, 1], [3, 0, 11, 3, 2], [3, 14, 42, 3, 2]];

export function Title() {
  const { w } = useStage();
  const art = useMemo(() => {
    const a = new Art(w, H + 22), gap = 9, x0 = Math.floor((w - (4 * W + 3 * gap)) / 2), top = 12;
    [..."2187"].forEach((d, k) => {
      const x = x0 + k * (W + gap), y = top + (k % 2 ? 2 : 0), at = new Uint8Array(W * H);
      for (const [bx, by, bw, bh] of NUMBERS[d]) for (let j = by; j < by + bh; j++) for (let i = bx; i < bx + bw; i++) at[j * W + i] = 1;
      for (const [n, cx, cy, cw, ch] of CHIPS) if (n === k) for (let j = cy; j < cy + ch; j++) for (let i = cx; i < cx + cw; i++) if (i < W && j < H) at[j * W + i] = 0;
      const on = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && at[j * W + i] === 1;
      // each hangs from the line by its own bit of string
      const hang = x + (d === "1" ? 14 : W >> 1);
      a.rect(hang, 3, 1, y - 2, STRING.gold);
      a.rect(hang + 1, 3, 1, y - 2, STRING.under);
      for (let j = -1; j <= H + 3; j++)
        for (let i = -1; i <= W; i++) {
          if (on(i, j)) continue;
          const lip = on(i, j - 1) ? 1 : on(i, j - 2) ? 2 : on(i, j - 3) ? 3 : 0;
          if (lip) a.dot(x + i, y + j, col(["brick:3", "sand:2", "denim:3"][lip - 1]));
          else if (on(i - 1, j) || on(i + 1, j) || on(i, j + 1) || on(i, j - 4) || on(i - 1, j - 3) || on(i + 1, j - 3) || on(i - 1, j - 1) || on(i + 1, j - 1)) a.dot(x + i, y + j, col("ink:1"));
        }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on(i, j)) a.dot(x + i, y + j, col(!on(i, j - 1) ? "dust:5" : !on(i + 1, j) ? "sand:3" : "sand:4"));
    });
    a.rect(0, 3, w, 1, STRING.gold);
    a.rect(0, 4, w, 1, STRING.under);
    [..."2187"].forEach((d, k) => knot((X, Y, c) => a.dot(X, Y, c), x0 + k * (W + gap) + (d === "1" ? 14 : W >> 1), 3, KNOT));
    return a;
  }, [w]);
  return <div className="name-of-it" role="heading" aria-level={1} aria-label="2187"><PixelArt art={art} /></div>;
}
