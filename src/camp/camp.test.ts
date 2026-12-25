import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sceneryOf } from "../game/scenery";
import { DRESS } from "../map/dress";
import { readMap } from "../map/mapData";
import { col, darker } from "../map/palette";
import { LEVELS, renderTile, type LevelN } from "../map/render";
import { apart, inside, onRing } from "../world/land";
import { newWorld } from "../world/start";
import { gateOf, layCamp, layPanels } from "./draw";
import { signed, type CampLook } from "./look";
import { shaded, tinted } from "./tint";

const map = readMap(JSON.parse(new TextDecoder().decode(readFileSync("public/maps/marlbrook.json"))));
const w = newWorld({ seed: 5, hard: 1, chipped: true, first: "saved" }), camps = sceneryOf(w, null, {}, () => true).camps;
const draw = (n: LevelN, tx: number, ty: number, size: number, c: CampLook) => {
  const lv = LEVELS[n], plain = renderTile(map, lv, tx, ty, size, "plain"), px = plain.slice();
  layCamp(px, map, lv, tx, ty, size, c, signed(c).sign, DRESS.plain);
  layPanels(px, map, lv, tx, ty, size, c);
  return { plain, px };
};

describe("camps on the map", () => {
  it("has yours and all the others on it", () => expect(camps.map((c) => c.id).sort()).toEqual(["baths", "chapel", "close", "glass", "home", "pool", "station"]));

  it("looks the same whether it's drawn on one big tile or four small ones, from every height", () => {
    for (const c of camps)
      for (const n of [1, 2, 3, 4, 5] as LevelN[])
        for (const [x, y] of [c.gate, c.fire]) {
          const size = 128, bx = Math.floor((x * LEVELS[n].apu) / size), by = Math.floor((y * LEVELS[n].apu) / size), big = draw(n, bx, by, size, c).px;
          for (const [qx, qy] of [[0, 0], [1, 1]]) {
            const part = draw(n, bx * 2 + qx, by * 2 + qy, 64, c).px;
            let off = 0;
            for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) if (part[j * 64 + i] !== big[(j + qy * 64) * 128 + i + qx * 64]) off++;
            expect(off, `${c.id} from ${n}`).toBe(0);
          }
        }
  });

  it("changes everything inside the wall, and nothing out on the street", () => {
    for (const c of camps)
      for (const n of [2, 4] as const) {
        const { apu } = LEVELS[n], size = 256, tx = Math.floor((c.middle[0] * apu) / size), ty = Math.floor((c.middle[1] * apu) / size), { plain, px } = draw(n, tx, ty, size, c), roofs = c.roofs.map((i) => map.pieces[i]);
        // a house that stands across the wall belongs to whichever side most of it is on
        const houses = map.pieces.filter((p) => p.x1 > c.middle[0] - 300 && p.x0 < c.middle[0] + 300 && p.y1 > c.middle[1] - 300 && p.y0 < c.middle[1] + 300).map((p) => ({ ...p, ours: c.roofs.includes(p.index) || inside(c.ring, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2) }));
        const under = (x: number, y: number, ours: boolean) => houses.some((p) => p.ours === ours && x > p.x0 - 2 / apu && x < p.x1 + 2 / apu && y > p.y0 - 8 - 2 / apu && y < p.y1 + 2 / apu);
        // clear of the wall itself, its shadow, and anything leaning over it
        const well = 14 + 2 / apu, clear = (x: number, y: number) => apart([x, y], onRing(c.ring, x, y)) > well;
        const own = (x: number, y: number) => roofs.some((p) => x > p.x0 - well && x < p.x1 + well && y > p.y0 - well && y < p.y1 + well + 6);
        let within = 0, same = 0, strays = 0;
        for (let j = 0; j < size; j++)
          for (let i = 0; i < size; i++) {
            const x = (tx * size + i + 0.5) / apu, y = (ty * size + j + 0.5) / apu, k = j * size + i, home = inside(c.ring, x, y);
            if (!clear(x, y)) continue;
            if (home) {
              within++;
              if (px[k] === plain[k] && !under(x, y, false)) same++;
            } else if (!own(x, y) && px[k] !== plain[k] && !under(x, y, true)) strays++;
          }
        expect(within, c.id).toBeGreaterThan(50);
        expect([same, strays], `${c.id} from ${n}`).toEqual([0, 0]);
      }
  });

  it("leans everything to the camp's own colour, and keeps light and dark in order", () => {
    const light = (c: number) => (c & 255) * 0.299 + ((c >>> 8) & 255) * 0.587 + ((c >>> 16) & 255) * 0.114, some = ["ink:1", "dust:1", "brick:2", "sand:2", "sand:3", "dust:5"].map(col), order = (f: (c: number) => number) => some.map((_, i) => i).sort((p, q) => light(f(some[p])) - light(f(some[q])));
    const red = (c: number) => c & 255, green = (c: number) => (c >>> 8) & 255, blue = (c: number) => (c >>> 16) & 255, leans = { blue: (c: number) => blue(c) - red(c), red: (c: number) => red(c) - green(c), green: (c: number) => green(c) - red(c), violet: (c: number) => blue(c) - green(c) };
    for (const [t, by] of Object.entries(leans) as [keyof typeof leans, (c: number) => number][]) {
      for (const c of some) expect(by(tinted(t, c)), t).toBeGreaterThan(by(c));
      expect(order((c) => tinted(t, c)), t).toEqual(order((c) => c));
      // shadows are one step darker behind anybody's wall
      expect(shaded(tinted(t, col("sand:3")))).toBe(tinted(t, darker(col("sand:3"))));
    }
  });

  it("has a gate that fills the gap in the wall, and looks different when it's open", () => {
    for (const c of camps)
      for (const A of [1, 2]) {
        const shut = gateOf(c, A, false), open = gateOf(c, A, true);
        expect(open.art.px.join()).not.toBe(shut.art.px.join());
        for (const g of [shut, open]) {
          expect(Math.abs(g.x + g.art.w / 2 - c.gate[0] * A), c.id).toBeLessThan(14 * A);
          expect(Math.abs(g.y + g.art.h / 2 - c.gate[1] * A), c.id).toBeLessThan(14 * A);
        }
      }
  });
});
