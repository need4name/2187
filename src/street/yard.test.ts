import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readMap } from "../map/mapData";
import { col } from "../map/palette";
import { LEVELS, renderTile, type LevelN } from "../map/render";
import { atHome, HOME } from "./home";
import { blue, gatePixels, inShade, layHome } from "./yard";

const map = readMap(JSON.parse(new TextDecoder().decode(readFileSync("public/maps/marlbrook.json"))));
const all: LevelN[] = [1, 2, 3, 4, 5];
const draw = (n: LevelN, tx: number, ty: number, size: number) => {
  const plain = renderTile(map, LEVELS[n], tx, ty, size), px = plain.slice();
  layHome(px, map, LEVELS[n], tx, ty, size);
  return { plain, px };
};

describe("home on the map", () => {
  it("looks the same whether it's drawn on one big tile or four small ones, from every height", () => {
    // round the gate, where the most is going on, and the corner across the yard from it
    for (const n of all)
      for (const [x, y] of [HOME.gate, HOME.fire, HOME.ring[13]]) {
        const size = 128, bx = Math.floor((x * LEVELS[n].apu) / size), by = Math.floor((y * LEVELS[n].apu) / size), big = draw(n, bx, by, size).px;
        for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const part = draw(n, bx * 2 + qx, by * 2 + qy, 64).px;
          let diff = 0;
          for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) if (part[j * 64 + i] !== big[(j + qy * 64) * 128 + i + qx * 64]) diff++;
          expect(diff).toBe(0);
        }
      }
  });

  it("changes everything inside the wall, and nothing out on the street", () => {
    for (const n of [2, 3, 4, 5] as const) {
      const { apu } = LEVELS[n], size = 256, tx = Math.floor((HOME.middle[0] * apu) / size), ty = Math.floor((HOME.middle[1] * apu) / size), { plain, px } = draw(n, tx, ty, size);
      // clear of the wall itself, its shadow, and anything leaning over it
      const well = 12 + 2 / apu, near = (x: number, y: number, want: boolean) => [[well, 0], [-well, 0], [0, well], [0, -well]].every(([p, q]) => atHome(HOME, x + p, y + q) === want);
      let inside = 0, same = 0, strays = 0;
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const x = (tx * size + i + 0.5) / apu, y = (ty * size + j + 0.5) / apu, k = j * size + i, home = atHome(HOME, x, y);
          if (home && near(x, y, true)) {
            inside++;
            if (px[k] === plain[k]) same++;
          } else if (!home && near(x, y, false) && px[k] !== plain[k]) strays++;
        }
      expect(inside).toBeGreaterThan(50);
      expect([same, strays]).toEqual([0, 0]);
    }
  });

  it("leans everything of yours to blue, and keeps light and dark in order", () => {
    const light = (c: number) => (c & 255) * 0.299 + ((c >>> 8) & 255) * 0.587 + ((c >>> 16) & 255) * 0.114, some = ["ink:1", "dust:1", "brick:2", "sand:2", "sand:3", "dust:5"].map(col);
    for (const c of some) expect(((blue(c) >>> 16) & 255) - (blue(c) & 255)).toBeGreaterThan(((c >>> 16) & 255) - (c & 255));
    const order = (f: (c: number) => number) => some.map((_, i) => i).sort((p, q) => light(f(some[p])) - light(f(some[q])));
    expect(order(blue)).toEqual(order((c) => c));
    // shadows are one step darker in the yard too
    expect(inShade(blue(col("sand:3")))).toBe(blue(col("sand:2")));
  });

  it("has a gate that fills the gap in the wall, and looks different when it's open", () => {
    for (const A of [1, 2]) {
      const shut = gatePixels(A, false), open = gatePixels(A, true);
      expect(open.art.px.join()).not.toBe(shut.art.px.join());
      for (const g of [shut, open]) {
        expect(Math.abs(g.x + g.art.w / 2 - HOME.gate[0] * A)).toBeLessThan(14 * A);
        expect(Math.abs(g.y + g.art.h / 2 - HOME.gate[1] * A)).toBeLessThan(14 * A);
      }
    }
  });
});
