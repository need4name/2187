import { describe, expect, it } from "vitest";
import palette from "../../art/palette.json";
import { col } from "../map/palette";
import { deadFigure, HUNTING, personFigure } from "./figures";
import { pointerPixels } from "./pointer";

const shades = (ramp: keyof typeof palette.ramps) => new Set(palette.ramps[ramp].colours.map((_, i) => col(`${ramp}:${i}`)));
const all = new Set((Object.keys(palette.ramps) as (keyof typeof palette.ramps)[]).flatMap((r) => [...shades(r)]));
const used = (p: { px: Uint32Array }) => new Set([...p.px].filter((c) => c >>> 24));
const some = (a: Set<number>, b: Set<number>) => [...a].some((c) => b.has(c));

const people = ["mara", "tomas", "wen"].flatMap((who) => [false, true].flatMap((low) => [false, true].flatMap((stride) => [false, true].map((left) => personFigure(who, low, stride, left)))));
const dead = (walks: number) => [0, 1, 2, 3, 4].flatMap((rags) => [0, 1, 2, 3, 4].flatMap((hair) => [false, true].map((stride) => deadFigure(walks, stride, rags, hair, stride))));

describe("everyone on the map", () => {
  it("is drawn only in the palette", () => {
    for (const p of [...people, ...[0, 1, 2, HUNTING].flatMap(dead)]) for (const c of used(p)) expect(all.has(c)).toBe(true);
  });

  it("keeps grey-green for the dead, and gold for your people", () => {
    for (const p of people) expect([some(used(p), shades("ash")), some(used(p), shades("gold"))]).toEqual([false, true]);
    for (const p of [0, 1, 2, HUNTING].flatMap(dead)) expect([some(used(p), shades("ash")), some(used(p), shades("gold"))]).toEqual([true, false]);
  });

  it("puts a red edge only on one that's after you", () => {
    const red = new Set([col("red:3")]);
    for (const p of [0, 1, 2].flatMap(dead)) expect(some(used(p), red)).toBe(false);
    for (const p of dead(HUNTING)) expect(some(used(p), red)).toBe(true);
  });

  it("stands its feet where it stands", () => {
    // where it stands is the outline under its feet; nothing is drawn below that
    for (const p of people) {
      const row = (y: number) => [...p.px.slice(y * p.w, (y + 1) * p.w)].some((c) => c >>> 24);
      expect(row(p.fy + 1)).toBe(false);
      expect(row(p.fy)).toBe(true);
    }
  });
});

describe("the pointer at the edge", () => {
  it("points the way it's told to", () => {
    const gold = col("gold:3");
    for (const [angle, dx, dy] of [[0, 1, 0], [Math.PI / 2, 0, 1], [Math.PI, -1, 0], [-Math.PI / 2, 0, -1]]) {
      const p = pointerPixels(angle), mid = (p.w - 1) / 2;
      expect(p.px[(mid + dy * 7) * p.w + mid + dx * 7]).toBe(gold);
      expect(p.px[(mid - dy * 7) * p.w + mid - dx * 7]).toBe(0);
    }
  });
});
