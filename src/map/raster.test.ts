import { describe, expect, it } from "vitest";
import { fillMask } from "./raster";

const sq = (x0: number, y0: number, x1: number, y1: number) => new Float64Array([x0, y0, x1, y0, x1, y1, x0, y1]);
const count = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);

describe("fillMask", () => {
  it("fills exactly the pixels whose centres are inside", () => {
    const m = new Uint8Array(100);
    fillMask([sq(2, 3, 5, 7)], 1, 0, 0, 10, 10, m);
    expect(count(m)).toBe(3 * 4);
    expect(m[3 * 10 + 2]).toBe(1);
    expect(m[3 * 10 + 5]).toBe(0);
    expect(m[7 * 10 + 2]).toBe(0);
  });

  it("leaves holes open", () => {
    const m = new Uint8Array(100);
    fillMask([sq(1, 1, 9, 9), sq(3, 3, 7, 7)], 1, 0, 0, 10, 10, m);
    expect(count(m)).toBe(64 - 16);
    expect(m[5 * 10 + 5]).toBe(0);
  });

  it("gives the same pixels however the grid is cut into windows", () => {
    const tri = new Float64Array([0.3, 0.2, 7.9, 3.1, 2.2, 9.7]);
    const whole = new Uint8Array(20 * 20);
    fillMask([tri], 2, 0, 0, 20, 20, whole);
    for (const [ox, oy] of [[0, 0], [10, 0], [0, 10], [10, 10]]) {
      const part = new Uint8Array(100);
      fillMask([tri], 2, ox, oy, 10, 10, part);
      for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) expect(part[y * 10 + x]).toBe(whole[(y + oy) * 20 + x + ox]);
    }
  });

  it("moves a shape before drawing it", () => {
    const m = new Uint8Array(100);
    fillMask([sq(0, 0, 2, 2)], 1, 0, 0, 10, 10, m, 1, 3, 4);
    expect(m[4 * 10 + 3]).toBe(1);
    expect(m[0]).toBe(0);
  });
});
