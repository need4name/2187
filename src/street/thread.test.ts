import { describe, expect, it } from "vitest";
import { nearestOn } from "./lines";
import { around, Dots, eachPixel, soften, stitches, type P } from "./thread";

const flat = (l: P[]) => l.flat();
const bent: P[] = [[0, 0], [60, 0], [60, 50], [120, 80]];

describe("the dashed line round a way", () => {
  it("runs all the way round, exactly as far off as the sound carries", () => {
    for (const line of [bent, [[10, 10], [80, 40]] as P[], [[5, 5]] as P[]]) {
      const ring = around(line, 20);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      for (const [x, y] of ring) expect(nearestOn(flat(line), x, y).d).toBeCloseTo(20, 0);
      // no gaps in it
      for (let i = 1; i < ring.length; i++) expect(Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1])).toBeLessThan(6);
    }
  });
});

describe("the string", () => {
  it("bends gently at a corner and still starts and ends where it did", () => {
    const s = soften(bent, 6);
    expect([s[0], s[s.length - 1]]).toEqual([bent[0], bent[bent.length - 1]]);
    for (const [x, y] of s) expect(nearestOn(flat(bent), x, y).d).toBeLessThan(3);
  });

  it("has no gaps between its pixels", () => {
    let last: P | null = null;
    eachPixel(bent, (x, y) => {
      if (last) expect(Math.max(Math.abs(x - last[0]), Math.abs(y - last[1]))).toBeLessThanOrEqual(1 + 1e-9);
      last = [x, y];
    });
  });

  it("keeps its stitches still on the ground as they come along it", () => {
    const at = (line: P[]) => {
      const d = new Dots(-500, -500, 500, 500, 1);
      stitches(d, line, 1, 2, 4, 3, 0);
      return new Set(d.xs.flatMap((x, i) => (d.cs[i] === 1 ? [`${x},${d.ys[i]}`] : [])));
    };
    const whole = at([[0, 0], [100, 0]]), later = at([[13, 0], [100, 0]]);
    for (const s of later) expect(whole.has(s), s).toBe(true);
  });
});
