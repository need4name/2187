import { describe, expect, it } from "vitest";
import { newGame } from "../game/acts";
import { Ears } from "../game/ears";
import { goInside, turn } from "../inside/rules";
import { Own } from "../inside/bot";
import { makeRng } from "../lineage/rng";
import { playOpening } from "../opening/auto";
import { openingWorld } from "../opening/rules";
import { airOf, openingAir, turnHeard, type Cue } from "../tell/heard";
import { GROUNDS, PLACE } from "../world/content";
import { beat, begin } from "../world/night";
import { newWorld } from "../world/start";
import { bed, BEDS, noteHz, SOUNDS, string, STRINGS, wave } from "./sounds";
import { stepOf, TUNES } from "./tunes";

describe("sounds", () => {
  it("are all made of real numbers, no louder than they should be, and don't click at either end", () => {
    for (const [k, s] of Object.entries(SOUNDS)) for (let n = 0; n < s.many; n++) {
      const w = wave(k, n);
      let most = 0;
      for (const v of w) most = Math.max(most, Number.isFinite(v) ? Math.abs(v) : 99);
      expect(most, k).toBeLessThanOrEqual(0.86);
      expect(most, `${k} can't be heard`).toBeGreaterThan(0.3);
      expect(Math.abs(w[0]), k).toBeLessThan(0.05);
      expect(Math.abs(w[w.length - 1]), k).toBeLessThan(0.05);
      expect(s.loud).toBeLessThanOrEqual(1);
    }
  });
  it("go round and round with no join, where they're meant to", () => {
    for (const k of Object.keys(BEDS)) {
      const w = bed(k);
      let step = 0;
      for (let i = 1; i < w.length; i++) step = Math.max(step, Math.abs(w[i] - w[i - 1]));
      expect(w.every(Number.isFinite), k).toBe(true);
      expect(Math.abs(w[0] - w[w.length - 1]), k).toBeLessThanOrEqual(step * 1.5 + 0.02);
    }
  });
});
describe("the music", () => {
  it("has strings that are in tune", () => {
    expect(noteHz(stepOf("a4"))).toBeCloseTo(440, 0);
    for (const n of STRINGS) {
      const { wave: w } = string(n), want = 24000 / noteHz(n);
      let best = 0, lag = 0;
      for (let l = Math.floor(want * 0.7); l < want * 1.4; l++) {
        let c = 0;
        for (let i = 0; i < 3000; i++) c += w[5000 + i] * w[5000 + i + l];
        if (c > best) [best, lag] = [c, l];
      }
      expect(Math.abs(lag - want), `string ${n}`).toBeLessThanOrEqual(1.01);
    }
  });
  it("can all be played on one guitar, with one hand on the bottom strings and one on the top", () => {
    for (const [k, t] of Object.entries(TUNES)) {
      expect(t.notes.length, k).toBeGreaterThan(8);
      for (const n of t.notes) {
        expect(n.n, k).toBeGreaterThanOrEqual(0);
        expect(n.n, k).toBeLessThanOrEqual(36);
        const { from } = string(n.n);
        expect(Math.abs(n.n - from), `${k}: ${n.n} is a long way from any string`).toBeLessThanOrEqual(3);
      }
      const at = new Map<number, number>();
      for (const n of t.notes) at.set(n.at, (at.get(n.at) ?? 0) + 1);
      expect(Math.max(...at.values()), k).toBeLessThanOrEqual(2);
      expect(t.long).toBeGreaterThan(14);
    }
  });
});
describe("what there is to hear", () => {
  const known = (l: Cue[], from: string) => {
    for (const c of l) {
      expect(SOUNDS[c.what], `${from}: nothing sounds like "${c.what}"`).toBeTruthy();
      expect(c.far ?? 0).toBeGreaterThanOrEqual(0);
      expect(c.far ?? 0).toBeLessThanOrEqual(1);
      expect(Math.abs(c.pan ?? 0)).toBeLessThanOrEqual(1);
    }
    return l;
  };
  it("has a sound for everything that happens indoors, and never a wall of it", () => {
    const heard = new Set<string>();
    for (const manner of ["careful", "careless", "monkey"] as const) for (let seed = 1; seed <= 4; seed++) {
      const w = newWorld({ seed: seed * 7, hard: 1, chipped: true }), id = ["chemist", "pub_high", "surgery_perry", "store"][seed - 1];
      w.parties.push({ id: "g1", people: ["mara", "tomas", "wen"], to: { kind: "place", id, at: PLACE[id].stand }, why: "anything", how: "quick", trouble: "home", state: "there", left: w.t, due: w.t + 4, at: 0, carry: {}, gifts: {}, implants: [], found: [], street: false, noise: 0 } as never);
      goInside(w, w.parties[0]);
      const own = new Own(manner, makeRng(seed));
      for (let k = 0; k < 260 && w.inside && !w.inside.over; k++) {
        own.think(w);
        turn(w);
        const l = known(turnHeard(w, w.inside!), `${id}, ${manner}`);
        expect(l.length).toBeLessThanOrEqual(9);
        for (const c of l) heard.add(c.what);
      }
    }
    for (const k of ["step", "door", "bag"]) expect([...heard]).toContain(k);
  });
  it("has one for everything that happens on the first day, and the moment it happens is the only thing you hear of it", () => {
    const g = newGame(openingWorld({ seed: 3, hard: 1, chipped: true, leader: "mara" })), ears = new Ears(), all: string[] = [];
    playOpening(g, "careless", undefined, null, (q) => {
      const l = known(ears.indoors(q.w), q.w.opening!.scene);
      all.push(...l.map((c) => c.what));
      const a = openingAir(q.w);
      for (const v of Object.values(a)) if (typeof v === "number") expect(v >= 0 && v <= 1).toBe(true);
    });
    expect(all.filter((c) => c === "stop").length).toBe(1);
    expect(all).toContain("horn");
    expect(all).toContain("bang");
  });
  it("knows what a night at the wall sounds like", () => {
    const w = newWorld({ seed: 9, hard: 2, chipped: true }), ears = new Ears(), heard = new Set<string>();
    w.t += 14;
    w.siege = begin(w, 45, { played: true });
    for (let k = 0; k < 18 && w.siege && !w.siege.done; k++) {
      ears.wall(w);
      beat(w);
      w.t += 0.5;
      for (const c of known(ears.wall(w), "the wall")) heard.add(c.what);
    }
    expect([...heard]).toContain("bang");
  });
  it("keeps every part of the air between nothing and all of it, wherever you look and whenever it is", () => {
    const w = newWorld({ seed: 4, hard: 1, chipped: true }), r = makeRng(5), tunes = new Set<string | null>();
    for (let k = 0; k < 400; k++) {
      w.t = r.next() * 24 * 700;
      w.below.phase = r.int(0, 5);
      const at = r.pick([w.home.middle, ...Object.values(GROUNDS).map((g) => g.middle)]), a = airOf(w, 0, { x: at[0], y: at[1], level: r.int(1, 5) }, { start: r.chance(0.1), foot: r.chance(0.3), days: r.chance(0.1), dead: r.int(0, 60) });
      for (const [n, v] of Object.entries(a)) if (typeof v === "number") expect(v >= 0 && v <= 1, `${n}: ${v}`).toBe(true);
      if (a.tune) expect(TUNES[a.tune]).toBeTruthy();
      tunes.add(a.tune);
    }
    expect(tunes.size).toBeGreaterThan(2);
  });
});
