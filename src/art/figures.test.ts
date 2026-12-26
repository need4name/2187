import { describe, expect, it } from "vitest";
import palette from "../../art/palette.json";
import { col } from "../map/palette";
import crew from "../content/people/crew.json";
import { ASLEEP, BIG_WALK, BURNER, BURNING_UP, deadFigure, fallenFigure, HUNTER, HUNTER_AFTER, HUNTING, personFigure, STILL, SUNNED, WALKER } from "./figures";
import { deadHeadPixels, HEAD, headPixels } from "./heads";
import { pointerPixels } from "./pointer";

const shades = (ramp: keyof typeof palette.ramps) => new Set(palette.ramps[ramp].colours.map((_, i) => col(`${ramp}:${i}`)));
const all = new Set((Object.keys(palette.ramps) as (keyof typeof palette.ramps)[]).flatMap((r) => [...shades(r)]));
const used = (p: { px: Uint32Array }) => new Set([...p.px].filter((c) => c >>> 24));
const some = (a: Set<number>, b: Set<number>) => [...a].some((c) => b.has(c));

const everybody = Object.keys(crew).filter((k) => k !== "about" && !(crew as Record<string, { later?: boolean }>)[k].later);
const people = everybody.flatMap((who) => [false, true].flatMap((low) => [false, true].flatMap((stride) => [false, true].map((left) => personFigure(who, low, stride, left)))));
const dead = (walks: number) => [0, 1, 2, 3, 4].flatMap((rags) => [0, 1, 2, 3, 4].flatMap((hair) => [false, true].map((stride) => deadFigure(walks, stride, rags, hair, stride))));

const fallen = ["back", "side"].flatMap((how) => [0, 1, 2].flatMap((rags) => [false, true].map((left) => fallenFigure(how, rags, left))));

describe("everyone on the map", () => {
  it("has a picture of each of the eight at home, no two alike", () => {
    expect(everybody).toHaveLength(8);
    const looks = everybody.map((who) => personFigure(who, false, false, false).px.join());
    expect(new Set(looks).size).toBe(8);
  });


  it("is drawn only in the palette", () => {
    for (const p of [...people, ...[0, 1, 2, HUNTING, ASLEEP].flatMap(dead), ...fallen]) for (const c of used(p)) expect(all.has(c)).toBe(true);
  });

  it("keeps grey-green for the dead, and gold for your people", () => {
    for (const p of people) expect([some(used(p), shades("ash")), some(used(p), shades("gold"))]).toEqual([false, true]);
    for (const p of [...[0, 1, 2, HUNTING, ASLEEP].flatMap(dead), ...fallen]) expect([some(used(p), shades("ash")), some(used(p), shades("gold"))]).toEqual([true, false]);
  });

  it("puts a red edge only on one that's after you", () => {
    const red = new Set([col("red:3")]);
    for (const p of [0, 1, 2].flatMap(dead)) expect(some(used(p), red)).toBe(false);
    for (const p of dead(HUNTING)) expect(some(used(p), red)).toBe(true);
  });

  it("draws the quick, the big and the listening ones so they can't be taken for the rest", () => {
    const rags = [0, 1, 2, 3, 4], plain = rags.flatMap((r) => rags.map((h) => deadFigure(0, false, r, h, false).px.join())), quick = deadFigure(0, false, 0, 0, false, false, true), big = deadFigure(BIG_WALK, false, 0, 0, false), still = deadFigure(STILL, false, 0, 0, false);
    expect(plain).not.toContain(quick.px.join());
    const high = (p: { px: Uint32Array; w: number; h: number }) => Array.from({ length: p.h }, (_, y) => [...p.px.slice(y * p.w, (y + 1) * p.w)].some((c) => c >>> 24)).filter(Boolean).length;
    expect(high(big)).toBeGreaterThan(high(quick) + 1);
    expect(high(still)).toBeGreaterThan(high(quick) + 1);
    const red = new Set([col("red:3")]);
    for (const p of [quick, big, still]) expect([some(used(p), red), some(used(p), shades("ash"))]).toEqual([false, true]);
    expect(some(used(deadFigure(BIG_WALK, true, 0, 0, true, true)), red)).toBe(true);
  });

  it("shows on the outside what the ones in the sun have on the inside", () => {
    const at = (walks: number, after = false, steam = -1) => deadFigure(walks, false, 0, 0, false, after, false, steam), four = [SUNNED, WALKER, BURNER, HUNTER].map((k) => at(k)), cyan = shades("cyan"), burnt = shades("rust"), red = new Set([col("red:3")]);
    expect(new Set([...four, deadFigure(0, false, 0, 0, false)].map((p) => p.px.join())).size).toBe(5);
    // fins and one long eye are machines' work; what the sun's done, and a cooler running red hot, aren't
    expect(four.map((p) => some(used(p), cyan))).toEqual([false, true, false, true]);
    expect(four.map((p) => some(used(p), burnt))).toEqual([true, false, true, false]);
    for (const p of [...four, at(HUNTER_AFTER, true), at(BURNING_UP, true), fallenFigure("face", 0, false, 1), fallenFigure("burnt", 0, true, 2)]) {
      expect([some(used(p), shades("ash")), some(used(p), shades("gold"))]).toEqual([true, false]);
      for (const c of used(p)) expect(all.has(c)).toBe(true);
    }
    expect([...four, at(HUNTER_AFTER, true), at(BURNING_UP, true)].map((p) => some(used(p), red))).toEqual([false, false, false, false, true, true]);
    // what's coming off it moves, and leaves its feet where they were
    const smoking = [0, 1, 2, 3].map((n) => at(BURNER, false, n));
    expect(new Set(smoking.map((p) => p.px.join())).size).toBeGreaterThan(2);
    for (const p of [...four, ...smoking, fallenFigure("face", 0, false, 3)]) {
      const row = (y: number) => [...p.px.slice(y * p.w, (y + 1) * p.w)].some((c) => c >>> 24);
      expect([row(p.fy), row(p.fy + 2)]).toEqual([true, false]);
    }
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

describe("heads, from far above", () => {
  const theirs = everybody.map((who) => headPixels(who, col("gold:2"))), dead = [0, 1, 2].map((n) => deadHeadPixels(n));

  it("are all one size, drawn only in the palette, and no two of your people's are alike", () => {
    for (const p of theirs) expect([p.w, p.h]).toEqual([HEAD.w, HEAD.h]);
    for (const p of [...theirs, ...dead]) for (const c of used(p)) expect(all.has(c)).toBe(true);
    expect(new Set(theirs.map((p) => p.px.join())).size).toBe(8);
  });

  it("are grey-green only for the dead, with a red edge only on one that's after you", () => {
    const red = new Set([col("red:3")]);
    for (const p of theirs) expect(some(used(p), shades("ash"))).toBe(false);
    for (const p of dead) expect([some(used(p), shades("ash")), some(used(p), red)]).toEqual([true, false]);
    for (const n of [0, 1, 2]) expect(some(used(deadHeadPixels(n, true)), red)).toBe(true);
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
