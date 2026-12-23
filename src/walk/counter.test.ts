import { describe, expect, it } from "vitest";
import { counterPixels, pointerPixels } from "./counter";
import { col, darker } from "../map/palette";

const GOLD = [0, 1, 2, 3, 4].map((i) => col(`gold:${i}`));
const PAVE = col("sand:4");

describe("the counter", () => {
  for (const level of [1, 2] as const) {
    it(`uses only gold and the ground one step darker (level ${level})`, () => {
      const p = counterPixels(level, 100, 100, () => PAVE);
      const used = new Set(p.px);
      used.delete(0);
      for (const c of used) expect([...GOLD, darker(PAVE)]).toContain(c);
      expect(used.has(darker(PAVE))).toBe(true); // it has a shadow
      // its foot is on the spot it stands on, its top lifted above
      expect(p.px[(100 - p.y0) * p.w + (100 - p.x0)]).not.toBe(0);
    });
  }

  it("throws its shadow down and to the right, like the buildings", () => {
    const p = counterPixels(2, 50, 50, () => PAVE);
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x] === darker(PAVE)) {
      sx += x + p.x0 - 50;
      sy += y + p.y0 - 50;
      n++;
    }
    expect(sx / n).toBeGreaterThan(0);
    expect(sy / n).toBeGreaterThan(0);
  });

  it("points the way", () => {
    const right = pointerPixels(0);
    const half = (right.w - 1) / 2;
    // the tip reaches further to the right than to the left
    const row = Array.from(right.px.slice(half * right.w, half * right.w + right.w));
    const filled = row.map((c, i) => (c === GOLD[3] ? i - half : NaN)).filter((v) => !isNaN(v));
    expect(Math.max(...filled)).toBeGreaterThan(-Math.min(...filled) + 2);
  });
});
