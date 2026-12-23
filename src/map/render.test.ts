import { describe, expect, it } from "vitest";
import { readMap, type RawMap } from "./mapData";
import { LEVELS, TILE, renderTile } from "./render";
import { col } from "./palette";

// a tiny made-up town: a road, a pavement, a house with a pitched roof and a shop with a flat roof
const ring = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1].map((v) => v * 10);
const raw: RawMap = {
  name: "test", units_per_metre: 2, w: 2560, h: 2560, chunk: 1280,
  origin: { lon: 0, lat: 0 }, start: [1280, 1280], credit: "",
  ground: [
    { x: 0, y: 0, l: [["pave", [[ring(0, 60, 128, 76)]]], ["road", [[ring(0, 64, 128, 72)]]]] },
    { x: 1, y: 0, l: [["pave", [[ring(128, 60, 256, 76)]]], ["road", [[ring(128, 64, 256, 72)]]]] },
  ],
  pieces: [
    { r: [ring(100, 30, 160, 58)], L: 3, w: "brick:2", k: 1, n: [-707, -707], c: [1300, 440] },
    { r: [ring(118, 80, 140, 96)], L: 2, w: "sand:1", k: 0, f: 2 },
  ],
};
const map = readMap(raw);

describe("renderTile", () => {
  it("draws the ground, the buildings and their shadows", () => {
    const t = renderTile(map, LEVELS[2], 0, 0);
    expect(t[(68 * 2) * TILE + 10]).toBe(col("dust:1")); // the road
    expect(t[(61 * 2) * TILE + 10]).toBe(col("sand:4")); // the pavement
    expect(t[(20 * 2) * TILE + 10]).toBe(col("sand:3")); // open ground
    expect(t[(31 * 2) * TILE + 210]).not.toBe(col("sand:3")); // a roof
  });

  it("draws the same tile the same way every time", () => {
    for (const lv of [LEVELS[1], LEVELS[2]]) {
      const a = renderTile(map, lv, 0, 0);
      const again = renderTile(map, lv, 0, 0);
      expect(again).toEqual(a);
    }
  });

  it("is the same picture whether drawn as one big tile or four small ones", () => {
    for (const lv of [LEVELS[1], LEVELS[2]]) {
      for (const [bx, by] of [[0, 0], [3, 1], [6, 2], [1, 0]]) {
        const big = renderTile(map, lv, bx, by, 128);
        for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const small = renderTile(map, lv, bx * 2 + qx, by * 2 + qy, 64);
          let diff = 0;
          for (let y = 0; y < 64; y++)
            for (let x = 0; x < 64; x++) if (small[y * 64 + x] !== big[(y + qy * 64) * 128 + x + qx * 64]) diff++;
          expect(diff).toBe(0);
        }
      }
    }
  });
});
