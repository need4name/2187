// Games put away by an earlier version still open, and go on.
import { describe, expect, it } from "vitest";
import { play } from "../game/player";
import { readSaved, saved } from "../game/saves";
import { makeRng } from "../lineage/rng";
import { step, stopped } from "./advance";
import { begin } from "./night";
import { newWorld, VERSION } from "./start";
import type { World } from "./types";

/** A game with everything in it that a world can have, with some of it taken out again, as if it hadn't been thought of yet. */
function old(cut: (w: World) => void): string {
  const w = newWorld({ seed: 12, hard: 1, chipped: false }), r = makeRng(2);
  play(w, 30, "careful", () => r.next());
  w.siege = begin(w, 40, { played: true });
  cut(w);
  return JSON.stringify({ ...saved(w, {}, 0), v: 1 });
}
const gone = (x: object, ...keys: string[]) => keys.forEach((k) => delete (x as Record<string, unknown>)[k]);
const goesOn = (w: World) => {
  const till = w.t + 72;
  for (let k = 0; k < 400 && w.t < till; k++) {
    w.calls = [];
    w.table = null;
    if (w.siege) {
      w.siege.played = false;
      if (w.siege.done) w.siege = null;
    }
    if (stopped(w)) return w.t;
    step(w, 0.5);
  }
  return till - w.t;
};

describe("a game from before", () => {
  it("opens in the middle of a bad night, from when nights were simpler", () => {
    const s = readSaved(old((w) => gone(w.siege!, "bigs", "bigCome", "over", "ear", "heard", "tried")))!;
    expect(s.v).toBe(VERSION);
    expect(s.w.siege).toMatchObject({ bigs: [], bigCome: 0, over: 0, ear: null, heard: false, tried: 0 });
    expect(goesOn(s.w)).toBeLessThanOrEqual(0);
  });
  it("has anything else that's been added since filled in, and nothing that was there changed", () => {
    let was!: World;
    const s = readSaved(old((w) => {
      was = structuredClone(w);
      gone(w.home, "warm", "keys");
      gone(w.home.yard, "stove");
      gone(w.below, "friend");
      gone(w.record, "held");
      gone(w, "radio", "coalition", "passing");
      gone(w.camps.pool, "deals");
      gone(w.places.chemist, "loud");
      gone(w.places, "hospital");
      for (const p of Object.values(w.people)) gone(p, "cope", "away");
      for (const p of w.parties) gone(p, "behind", "late");
    }))!;
    expect(s.w.home.yard.stove).toBe(0);
    expect(s.w.home.keys).toEqual([]);
    expect(s.w.places.hospital).toBeTruthy();
    expect(Object.values(s.w.people).every((p) => p.cope !== undefined && p.away !== undefined)).toBe(true);
    expect(Object.keys(s.w.people).sort()).toEqual(Object.keys(was.people).sort());
    expect(s.w.people.mara.stats).toEqual(was.people.mara.stats);
    expect(s.w.home.stores).toEqual(was.home.stores);
    expect(s.w.bonds).toEqual(was.bonds);
    expect(goesOn(s.w)).toBeLessThanOrEqual(0);
  });
  it("isn't opened if it isn't one, or if it's from a version that hasn't been written yet", () => {
    expect(readSaved("hello")).toBeNull();
    expect(readSaved("{}")).toBeNull();
    expect(readSaved('{"is":"2187","v":1}')).toBeNull();
    expect(readSaved(old(() => {}).replace('"is":"2187","v":1', `"is":"2187","v":${VERSION + 1}`))).toBeNull();
  });
});
