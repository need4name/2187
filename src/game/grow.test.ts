// Home growing on the real map (bible 7), and several groups out on it at once (bible 14.2).
import { describe, expect, it } from "vitest";
import { makeRng } from "../lineage/rng";
import { NEAR, LOTS, PLACE, PLACES } from "../world/content";
import { around, area, inside, onRing, stretches, apart } from "../world/land";
import { athome, canGo } from "../world/people";
import { newWorld } from "../world/start";
import { send } from "../world/trips";
import { GOODS, POSTS, type World } from "../world/types";
import { page } from "../tell/pages";
import { view } from "../tell/view";
import { act, newGame, pass, stakeStop } from "./acts";
import { play } from "./player";
import type { Game } from "./types";

const lived = (days: number, seed = 11): Game => {
  const w = newWorld({ seed, hard: 1, chipped: false }), r = makeRng(seed);
  play(w, days, "careful", () => r.next());
  w.calls = [];
  w.siege = null;
  w.table = null;
  return newGame(w);
};
/** Does the line cross itself anywhere? */
const knots = (r: readonly [number, number][]) => {
  const side = (a: readonly number[], b: readonly number[], c: readonly number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  let n = 0;
  for (let i = 0; i < r.length; i++)
    for (let j = i + 2; j < r.length; j++) {
      if (i === 0 && j === r.length - 1) continue;
      const a = r[i], b = r[(i + 1) % r.length], c = r[j], d = r[(j + 1) % r.length];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) n++;
    }
  return n;
};
const near = (w: World) => [...NEAR, ...LOTS].filter((b) => !inside(w.home.ring, b.middle[0], b.middle[1])).sort((a, b) => apart(a.middle, onRing(w.home.ring, ...(a.middle as [number, number]))) - apart(b.middle, onRing(w.home.ring, ...(b.middle as [number, number]))));

describe("staking out a longer wall", () => {
  const start = lived(30);
  it("goes round what you touch, in one line with no knots, and lets go when you touch it again", () => {
    const g = newGame(structuredClone(start.w)), was = area(g.w.home.ring), want = near(g.w).slice(0, 6);
    act(g, "stake:begin");
    let last = was;
    for (const b of want) {
      act(g, `stake:${b.id}`);
      const ring = g.ui.stakes!.ring;
      expect(knots(ring), b.id).toBe(0);
      expect(inside(ring, b.middle[0], b.middle[1]), b.id).toBe(true);
      // everything that was inside still is
      for (const [x, y] of g.w.home.ring) expect(inside(ring, x, y) || apart([x, y], onRing(ring, x, y)) < 6).toBe(true);
      expect(area(ring)).toBeGreaterThanOrEqual(last * 0.99);
      last = area(ring);
    }
    act(g, `stake:${want[5].id}`);
    expect(g.ui.stakes!.more).toHaveLength(5);
    for (let k = 0; k < 5; k++) act(g, "stake:undo");
    expect(g.ui.stakes!.ring).toEqual(g.w.home.ring);
    expect(g.ui.stakes!.long).toBe(0);
    act(g, "stake:leave");
    expect(g.ui.stakes).toBeNull();
  });
  it("won't go through somebody else's wall, or round a place full of the dead", () => {
    const g = newGame(structuredClone(start.w)), full = PLACES.filter((p) => !g.w.places[p.id].mine && g.w.places[p.id].asleep > 0).sort((a, b) => a.far - b.far)[0];
    act(g, "stake:begin");
    act(g, `stake:spot:${full.middle[0]}:${full.middle[1]}`);
    expect(stakeStop(g.w, g.ui.stakes!.ring)).toBeTruthy();
    const was = g.w.home.ring;
    act(g, "stake:build");
    expect(g.w.home.plan).toBeNull();
    expect(g.w.home.ring).toBe(was);
  });
  it("gets built, and then it's home: longer to hold, more room, and the gate still in it", () => {
    const g = newGame(structuredClone(start.w)), w = g.w, was = { long: around(w.home.ring), room: area(w.home.ring), wall: structuredClone(w.home.wall) };
    act(g, "stake:begin");
    for (const b of near(w).slice(0, 4)) act(g, `stake:${b.id}`);
    expect(stakeStop(w, g.ui.stakes!.ring)).toBeNull();
    Object.assign(w.home.stores, { timber: 900, parts: 900, food: 200, water: 200 });
    act(g, "stake:build");
    expect(w.home.plan).toBeTruthy();
    expect(w.home.works.some((x) => x.what === "long")).toBe(true);
    const r = makeRng(5);
    for (let d = 0; d < 60 && w.home.plan; d++) {
      Object.assign(w.home.stores, { timber: 900, parts: 900, food: 200, water: 200 });
      play(w, 1, "careful", () => r.next());
    }
    expect(w.home.plan).toBeNull();
    expect(around(w.home.ring)).toBeGreaterThan(was.long);
    expect(area(w.home.ring)).toBeGreaterThan(was.room * 1.1);
    expect(apart(w.home.gate, onRing(w.home.ring, ...w.home.gate))).toBeLessThan(1);
    const s = stretches(w.home);
    for (const p of POSTS) expect(s[p]).toBeGreaterThan(0);
    for (const p of POSTS) expect(w.home.wall[p].health).toBeGreaterThan(0);
  }, 20000);
});

describe("several groups out at once", () => {
  it("each has its own errand, its own time and its own face on the line, and every one of them is asked about by name", () => {
    const g = lived(40, 6), w = g.w;
    for (const p of w.parties.splice(0)) for (const id of p.people) w.people[id].out = null;
    for (const p of athome(w)) Object.assign(p, { tired: 0, hurt: 0, sick: 0, strain: 10 });
    const free = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader), to = ["farm_perry", "chemist", "store"], why = ["food", "medicine", "timber"] as const;
    expect(free.length).toBeGreaterThanOrEqual(6);
    const sent = to.map((id, i) => send(w, { to: { kind: "place", id, at: PLACE[id].stand }, people: free.slice(i * 2, i * 2 + 2).map((p) => p.id), why: why[i], how: i === 1 ? "quietly" : "as usual", trouble: "call" })!);
    expect(sent.every(Boolean)).toBe(true);
    expect(new Set(sent.map((p) => p.due)).size).toBe(3);
    const v = view(g);
    expect(v.due.map((d) => d.party)).toEqual(sent.map((p) => p.id)); // their heads, on the line of the day
    expect(v.due.map((d) => d.who)).toEqual(sent.map((p) => p.people[0]));
    for (const p of sent) for (const id of p.people) expect(v.faces.some((f) => f.who === id), `${id} isn't at home`).toBe(false);
    for (const p of sent) {
      act(g, `open:party:${p.id}`);
      const s = JSON.stringify(page(g, g.ui.pages[g.ui.pages.length - 1]));
      for (const id of p.people) expect(s).toContain(w.people[id].name);
      act(g, "shut");
    }
    // calling one of them home leaves the others at it
    act(g, `party:${sent[0].id}:home`);
    expect(sent[0].state).toBe("back");
    expect(sent[1].state).toBe("out");
    // and in the end they're all back, or somebody's looking for them
    for (let k = 0; k < 400 && w.parties.length; k++) {
      for (const c of [...w.calls]) {
        const i = c.tags.findIndex((t) => t.do === "home" || t.best);
        act(g, `answer:${c.id}:${i >= 0 ? i : c.tags.length ? 0 : -1}`);
      }
      if (w.inside) act(g, "in:leave");
      if (w.table) act(g, "table:leave");
      act(g, "sun");
      pass(g, 3);
    }
    expect(w.parties).toEqual([]);
    for (const p of sent) for (const id of p.people) expect(w.people[id].dead || w.people[id].out === null || w.people[id].out === "x", id).toBeTruthy();
    for (const k of GOODS) expect(w.home.stores[k]).toBeGreaterThanOrEqual(0);
  }, 20000);
});
