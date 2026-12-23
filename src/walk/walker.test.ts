import { describe, expect, it } from "vitest";
import { advance, PACE, pointAlong, startWalk } from "./walker";

describe("walking a route", () => {
  it("moves at the set pace and stops at the end", () => {
    const w = startWalk([0, 0, 30, 0, 30, 40], []); // 70 units = 35 m
    expect(w.total).toBe(70);
    advance(w, 1);
    expect(w.at).toBeCloseTo(PACE * 2, 6);
    expect(pointAlong(w, w.at)[0]).toBeCloseTo(PACE * 2, 6);
    expect(advance(w, 100)).toBe(false);
    expect(pointAlong(w, w.at)).toEqual([30, 40]);
  });

  it("goes slower while wading", () => {
    const dry = startWalk([0, 0, 100, 0], []);
    const wet = startWalk([0, 0, 100, 0], [0, 100]);
    advance(dry, 1);
    advance(wet, 1);
    expect(wet.at).toBeCloseTo(dry.at * 0.4, 6);
  });

  it("changes pace where the water starts", () => {
    const w = startWalk([0, 0, 100, 0], [PACE * 2, 100]); // dry for one second's walk, then wading
    advance(w, 2);
    expect(w.at).toBeCloseTo(PACE * 2 * 1.4, 6);
  });
});
