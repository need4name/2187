import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blown, dipsIn, DRESS, type Dress } from "./dress";
import { readMap } from "./mapData";
import { everyColour } from "./palette";
import { LEVELS, renderTile, type LevelN } from "./render";
import { dateOf, dayOf, dustStorm, lying, OUT_IN, weatherOf, whiteWeek, yearOf, type Sky } from "../world/calendar";

const map = readMap(JSON.parse(new TextDecoder().decode(readFileSync("public/maps/marlbrook.json")))), palette = new Set(everyColour());
const bright = (px: number) => (px & 255) * 0.299 + ((px >>> 8) & 255) * 0.587 + ((px >>> 16) & 255) * 0.114;

describe("the town through the year", () => {
  it("only ever uses the game's own colours, at every height, and its tiles still meet without a seam", () => {
    for (const d of Object.keys(DRESS) as Dress[])
      for (const n of [1, 2, 3, 4, 5] as LevelN[]) {
        const lv = LEVELS[n], tx = Math.floor((2300 * lv.apu) / 128), ty = Math.floor((9250 * lv.apu) / 128), big = renderTile(map, lv, tx, ty, 128, d);
        expect([...new Set(big)].filter((c) => !palette.has(c)), `${d} at ${n}`).toEqual([]);
        for (const [qx, qy] of [[0, 0], [1, 1]]) {
          const small = renderTile(map, lv, tx * 2 + qx, ty * 2 + qy, 64, d);
          let off = 0;
          for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (small[y * 64 + x] !== big[(y + qy * 64) * 128 + x + qx * 64]) off++;
          expect(off, `${d} at ${n}`).toBe(0);
        }
      }
  });
  it("never swaps which ground is paler than which, whatever's lying on it", () => {
    for (const [d, w] of Object.entries(DRESS)) {
      const order = [w.ground.pave, w.open, w.ground.green, w.road].map(bright);
      for (let i = 1; i < order.length; i++) expect(order[i], d).toBeLessThanOrEqual(order[i - 1]);
      expect(bright(w.road), d).toBeLessThan(bright(w.open) - 20);
    }
    expect(bright(blown(DRESS.plain.road))).toBeLessThan(bright(blown(DRESS.plain.open)));
  });
  it("has its dips where it always has them", () => {
    const all = dipsIn(0, 0, 3000, 3000), part = dipsIn(1000, 1000, 1500, 1500);
    expect(all.length).toBeGreaterThan(300);
    for (const d of part) expect(all).toContainEqual(d);
  });
});

describe("the year", () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1), days = (month: string[], of: (sky: Sky) => boolean) => {
    let n = 0, all = 0;
    for (const seed of seeds) for (let d = 0; d < 730; d++) if (month.includes(dateOf(d).month)) { all++; if (of(weatherOf({ seed }, d).sky)) n++; }
    return n / all;
  };
  const wet = (s: Sky) => s === "rain" || s === "storm";
  it("is scorched and dry in summer, stormy in autumn, and mild and wet in winter", () => {
    expect(days(["July", "August"], wet)).toBeLessThan(0.3);
    expect(days(["July"], (s) => s === "scorch")).toBeGreaterThan(0.1);
    expect(days(["October", "November"], wet)).toBeGreaterThan(0.5);
    expect(days(["October", "November"], (s) => s === "storm")).toBeGreaterThan(0.18);
    expect(days(["December", "January", "February"], wet)).toBeGreaterThan(0.45);
    expect(days(["May", "June", "July", "August"], (s) => s === "snow" || s === "frost")).toBe(0);
  });
  it("has one white week, in the first winter always and in some after, and dust at the end of every summer", () => {
    for (const seed of seeds) {
      const first = whiteWeek({ seed }, 2188)!;
      expect(["January", "February"]).toContain(dateOf(first.from).month);
      expect(yearOf(first.from)).toBe(2188);
      expect(weatherOf({ seed }, first.from).sky).toBe("snow");
      for (let d = first.from; d < first.from + first.days; d++) expect(lying({ seed }, d)).toBe(true);
      expect(lying({ seed }, first.from - 1) || lying({ seed }, first.from + first.days)).toBe(false);
      const dust = dustStorm({ seed }, 2187);
      expect(["August", "September"]).toContain(dateOf(dust.from).month);
      expect(weatherOf({ seed }, dust.from).sky).toBe("dust");
      expect(dayOf(0)).toBe(0);
      expect(weatherOf({ seed }, 0).sky).toBe("clear");
    }
    const later = seeds.filter((seed) => whiteWeek({ seed }, 2190)).length;
    expect(later).toBeGreaterThan(3);
    expect(later).toBeLessThan(22);
  });
  it("is harder to see and be heard in, in anything but fair weather", () => {
    for (const s of ["rain", "storm", "snow", "dust"] as Sky[]) {
      expect(OUT_IN[s].sees).toBeLessThan(1);
      expect(OUT_IN[s].heard).toBeLessThan(1);
    }
  });
});
