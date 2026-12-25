// Nights at the wall (bible 7 and 8.7): the ones that break it, the ones that come over it, and the one that listens.
import { describe, expect, it } from "vitest";
import { play } from "../game/player";
import { makeRng } from "../lineage/rng";
import { begin, beat, farShot, hands, shootEar } from "./night";
import { newWorld } from "./start";
import { POSTS, type World } from "./types";

const copy = (w: World): World => JSON.parse(JSON.stringify(w));
const weeks = (() => {
  const w = newWorld({ seed: 5, hard: 1, chipped: false }), r = makeRng(3);
  play(w, 40, "careful", () => r.next());
  w.calls = [];
  w.siege = null;
  w.t = Math.floor(w.t / 24) * 24 + 21;
  w.home.stores.rounds = 60;
  return w;
})();
const night = (n: number, set: (w: World) => void = () => {}) => {
  const w = copy(weeks);
  w.siege = begin(w, n, { from: "north", played: true });
  Object.assign(w.siege, { bigCome: 0, ear: null, coming: 0 });
  set(w);
  return w;
};
const pass = (w: World, beats: number) => {
  for (let i = 0; i < beats && w.siege && !w.siege.done; i++) {
    w.t += 0.5;
    beat(w);
  }
  return w;
};

describe("a bad night", () => {
  it("brings the big ones and the listener only when there are a lot of them", () => {
    const has = (n: number) => Array.from({ length: 40 }, (_, k) => {
      const w = copy(weeks);
      for (let i = 0; i < k; i++) begin(w, 1);
      return begin(w, n);
    });
    expect(has(18).every((s) => s.bigCome === 0 && s.ear === null)).toBe(true);
    const many = has(160);
    expect(many.some((s) => s.bigCome >= 2)).toBe(true);
    expect(many.some((s) => s.ear !== null)).toBe(true);
    expect(many.every((s) => s.bigCome <= 4)).toBe(true);
  });
  it("a big one brings a wall down that a crowd wouldn't, unless somebody shoots it", () => {
    const alone = night(60, (w) => {
      w.siege!.bigs = [{ at: "north", left: 8 }];
      w.siege!.guards = {};
      w.siege!.guns = false;
      w.home.wall.north = { ...w.home.wall.north, tier: 0, health: 60 };
    });
    pass(alone, 16);
    expect(alone.siege!.broke).toContain("north");
    const shot = night(60, (w) => {
      w.siege!.bigs = [{ at: "north", left: 8 }];
      w.siege!.guns = true;
      w.siege!.guards = Object.fromEntries(hands(w).slice(0, 6).map((p) => [p.id, "north" as const]));
      w.home.wall.north = { ...w.home.wall.north, tier: 0, health: 60 };
    });
    pass(shot, 16);
    expect(shot.siege!.bigs).toEqual([]);
    expect(shot.siege!.broke).toEqual([]);
    expect(shot.home.stores.rounds).toBeLessThan(60);
  });
  it("goes where the noise is", () => {
    // it's a chance every half hour, so any one night can go the other way: twenty of them
    let went = 0;
    for (let k = 0; k < 20; k++) {
      const w = night(60, (x) => {
        x.dice += k * 7919;
        x.siege!.bigs = [{ at: "north", left: 99 }];
        x.siege!.lure = "south";
      });
      pass(w, 12);
      if ((w.siege!.bigs[0]?.at ?? "south") === "south") went++;
    }
    expect(went).toBeGreaterThan(16);
  });
  it("some of a crowd get over the top, and somebody has to deal with them", () => {
    let over = 0;
    for (let k = 0; k < 12; k++) {
      const w = night(80, (x) => {
        for (let i = 0; i < k; i++) begin(x, 1);
        x.siege!.on.east = 30;
        x.home.lit = false;
        x.home.yard.towers = 0;
      });
      pass(w, 6);
      over += w.siege!.over;
    }
    expect(over).toBeGreaterThan(3);
  });
  it("falls apart when the one that's listening goes down, and only then", () => {
    const w = night(100, (x) => {
      x.siege!.ear = "west";
      x.siege!.heard = true;
      x.siege!.coming = 60;
      for (const p of POSTS) x.siege!.on[p] = 8;
    });
    const f = farShot(w)!;
    expect(f.odds).toBeGreaterThan(0.05);
    let tries = 0;
    while (w.siege!.ear && tries++ < 60) {
      const was = { coming: w.siege!.coming, rounds: w.home.stores.rounds }, hit = shootEar(w);
      if (!hit) expect(w.siege!.coming).toBe(was.coming);
      else expect(w.siege!.coming).toBeLessThan(was.coming * 0.5);
      expect(w.home.stores.rounds).toBe(was.rounds - 3);
      expect(shootEar(w)).toBe(false); // not twice in the same half hour
      w.t += 0.5;
      w.home.stores.rounds = 60;
    }
    expect(w.siege!.ear).toBeNull();
    expect(w.found).toContain("listener");
  });
  it("wire that comes down goes back up when somebody's mending", () => {
    const w = copy(weeks);
    w.flags.torn = 2;
    w.home.yard.traps = 3;
    w.home.stores.timber = 60;
    for (const p of POSTS) w.home.wall[p].health = 100;
    const r = makeRng(9);
    for (let d = 0; d < 12 && (w.flags.torn as number) >= 2; d++) play(w, 1, "careful", () => r.next());
    expect(w.flags.torn).toBeLessThan(2);
    expect(w.home.yard.traps).toBeGreaterThanOrEqual(3);
  });
});
