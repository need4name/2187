import { describe, expect, it } from "vitest";
import { makeWalk, onward, pointAlong, restOf } from "./walker";

describe("walking a way", () => {
  it("moves at the speed given and stops at the end", () => {
    const w = makeWalk([0, 0, 30, 0, 30, 40], []);
    expect(w.total).toBe(70);
    const at = onward(w, 0, 1, 11, 0.4);
    expect(at).toBeCloseTo(11, 6);
    expect(pointAlong(w, at)[0]).toBeCloseTo(11, 6);
    expect(onward(w, at, 100, 11, 0.4)).toBe(70);
    expect(pointAlong(w, 70)).toEqual([30, 40]);
  });

  it("goes slower while wading", () => {
    const wet = makeWalk([0, 0, 100, 0], [0, 100]);
    expect(onward(wet, 0, 1, 10, 0.4)).toBeCloseTo(4, 6);
  });

  it("changes pace where the water starts", () => {
    const w = makeWalk([0, 0, 100, 0], [10, 100]); // dry for one second's walk, then wading
    expect(onward(w, 0, 2, 10, 0.4)).toBeCloseTo(14, 6);
  });

  it("knows what's left of the way", () => {
    const w = makeWalk([0, 0, 30, 0, 30, 40], []);
    expect(restOf(w, 10)).toEqual([10, 0, 30, 0, 30, 40]);
    expect(restOf(w, 50)).toEqual([30, 20, 30, 40]);
    expect(restOf(w, 70)).toEqual([30, 40]);
  });
});
