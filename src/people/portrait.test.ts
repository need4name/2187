import { describe, expect, it } from "vitest";
import { everyColour } from "../map/palette";
import { newWorld } from "../world/start";
import { lookOf } from "./look";
import { headOf } from "./head";
import { dressOf, figureOf } from "./figure";
import { machinePortrait } from "./machines";
import { portrait, type Look } from "./portrait";
import checks from "./portrait.check.json";

/** the same sum as tools/art/portrait_check.py */
function print(px: Uint32Array): number {
  let h = 2166136261;
  for (const p of px) {
    const v = p >>> 24 ? ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255) : 1 << 24;
    for (const k of [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255]) h = Math.imul(h ^ k, 16777619) >>> 0;
  }
  return h;
}
const palette = new Set(everyColour());
const allowed = (px: Uint32Array) => [...px].every((p) => p === 0 || palette.has(p));

describe("portraits", () => {
  it("draws every face exactly as the agreed kit does", () => {
    for (const c of checks as unknown as (Look & { print: number })[]) expect(print(portrait(c).px), `${c.style} ${c.top}`).toBe(c.print);
  });
  it("gives everybody in the world a face, a small head and a figure, all in the palette", () => {
    const w = newWorld({ seed: 3, hard: 1, chipped: true });
    for (const p of Object.values(w.people)) {
      const l = lookOf(w, p), face = l.face ? machinePortrait(l.face) : portrait(l);
      for (const pic of [face, headOf(l, 1), figureOf(dressOf(l), false, false, false, true)]) {
        expect(pic.px.some((x) => x !== 0)).toBe(true);
        expect(allowed(pic === face ? pic.px : pic.px.filter((x) => x !== 1)), p.name).toBe(true);
      }
    }
  });
  it("wraps up anybody too small to stand", () => {
    const w = newWorld({ seed: 3, hard: 1, chipped: true }), small = { ...w.people.jo, born: Math.floor(w.t / 24) - 90 }, l = lookOf(w, small);
    expect(l.stage).toBe("baby");
    for (const seed of [1, 2, 3, 4, 8, 12]) {
      const pic = portrait({ ...l, seed });
      expect(pic.px.some((x) => x !== 0)).toBe(true);
      expect(allowed(pic.px)).toBe(true);
      expect(allowed(headOf({ ...l, seed }, 1).px.filter((x) => x !== 1))).toBe(true);
    }
  });
  it("greys with age and never makes a child look forty", () => {
    const w = newWorld({ seed: 3, hard: 1, chipped: true }), jo = w.people.jo, young = lookOf(w, jo);
    expect(young.hair).toBe("red");
    expect(young.stage).toBe("young");
    expect(lookOf({ t: w.t + 24 * 365 * 45 }, jo)).toMatchObject({ hair: expect.stringMatching(/grey|white/), stage: "elder" });
    expect(lookOf({ t: w.t }, { ...jo, born: Math.floor(w.t / 24) - 365 * 5 })).toMatchObject({ stage: "child", shape: "child", beard: "none" });
  });
});
