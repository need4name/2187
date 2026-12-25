import { describe, expect, it } from "vitest";
import { GROUNDS } from "../world/content";
import { newWorld } from "../world/start";
import { arrowsNear, ghostOf, Names, seesGhosts } from "./ghosts";

const dead = (id: number, x: number, mood = "wandering") => ({ id, x, y: 0, mood });
describe("what only somebody with a chip in can see", () => {
  it("is a name over one of them at a time, and each of them has a turn", () => {
    const n = new Names(), l = [dead(1, 10), dead(2, 20), dead(3, 30, "after"), dead(4, 500)], turns: (number | null)[] = [];
    for (let k = 0; k < 800; k++) {
      n.step(0.05, l, { x: 0, y: 0 });
      if (turns[turns.length - 1] !== n.on) turns.push(n.on);
    }
    // the nearest, a rest, the next: never one that's after you, or out of sight, and nobody twice
    expect(turns).toEqual([1, null, 2, null]);
    n.step(0.05, l, null);
    expect(n.on).toBe(null);
  });
  it("goes when they do", () => {
    const n = new Names();
    n.step(0.05, [dead(7, 5)], { x: 0, y: 0 });
    expect(n.on).toBe(7);
    n.step(0.05, [], { x: 0, y: 0 });
    expect(n.on).toBe(null);
  });
  it("is always the same name for the same one, and it's still counting their steps", () => {
    let counted = 0;
    for (let id = 0; id < 200; id++) {
      const a = ghostOf(id, 3), b = ghostOf(id, 40);
      expect(a.name).toBe(b.name);
      expect(a.says).not.toContain("{");
      if (/steps/.test(a.says)) {
        counted++;
        expect(Number(/[\d,]+/.exec(b.says)![0].replace(/,/g, ""))).toBeGreaterThan(Number(/[\d,]+/.exec(a.says)![0].replace(/,/g, "")));
      } else expect(a.says).toBe(b.says);
    }
    expect(counted).toBeGreaterThan(5);
  });
  it("is only there for some of us", () => {
    const w = newWorld({ seed: 3, hard: 1, chipped: true }), plain = newWorld({ seed: 3, hard: 1, chipped: false });
    expect(seesGhosts(w, w.leader)).toBe(true);
    expect(seesGhosts(plain, plain.leader)).toBe(false);
    expect(seesGhosts(w, "nobody")).toBe(false);
  });
  it("points every arrow the way of the station, until some of them don't", () => {
    const w = newWorld({ seed: 3, hard: 1, chipped: true }), [x, y] = w.home.gate, l = arrowsNear(w, x, y, 700), [sx, sy] = GROUNDS.station.gate;
    expect(l.length).toBeGreaterThan(12);
    for (const a of l) {
      expect(Math.hypot(a.dx, a.dy)).toBeCloseTo(1);
      expect(a.dx * (sx - a.x) + a.dy * (sy - a.y)).toBeGreaterThanOrEqual(0);
    }
    w.below.phase = 2;
    const some = arrowsNear(w, x, y, 700).filter((a, i) => a.dx !== l[i].dx).length;
    w.below.phase = 4;
    const all = arrowsNear(w, x, y, 700);
    expect(some).toBeGreaterThan(0);
    expect(all.every((a) => a.dx * (x - a.x) + a.dy * (y - a.y) >= 0)).toBe(true);
  });
});
