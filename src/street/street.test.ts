import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { alongRoute, decodeNav, findRoute, locate } from "../walk/nav";
import { makeWalk } from "../walk/walker";
import { keepClear } from "./clear";
import { goAlong, lengthOf, nearestOn, payOut } from "./lines";
import { choices, foretell, inSight, whoHears } from "./plan";
import { R, type Pace } from "./rules";
import { ears, step, type Dead, type Going, type Nest, type Street } from "./street";
import scene from "./testing/on_foot.json";
import { hearing, roughly } from "./words";

// the real map the game plays on, and the agreed picture of being out on foot (art/ui/on_foot.png) laid out on it: these
// are the streets' own rules, with nobody's day going on round them
const nav = decodeNav(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz"))));
const CHEMIST: [number, number] = [2653, 9043.7];
const one = (id: number, d: Partial<Dead>): Dead => ({
  id, x: 0, y: 0, walks: 0, rags: 0, hair: 0, left: false, mood: "wandering", nest: -1, inside: false, wait: 1000, goal: null, heard: [d.x ?? 0, d.y ?? 0], quiet: 0, path: [], aim: null, dice: 7 + id, walked: 0, ...d, spot: [d.x ?? 0, d.y ?? 0],
});
const people = scene.people.map((p, i) => ({ who: p.who, x: p.at[0], y: p.at[1], way: i ? [...scene.people[i - 1].at] : [], walked: 0, left: false, moving: false })), lead = people[0];
const nests: Nest[] = scene.nests.map((n) => ({ id: n.id, called: n.called, door: n.door as [number, number], asleep: n.asleep, known: true, stirring: 0 }));
const bare = (dead: Partial<Dead>[], indoors: Nest[] = []): Street => ({ people: people.map((p) => ({ ...p, way: [...p.way] })), dead: dead.map((d, i) => one(i, d)), nests: indoors, nextId: 100, home: null });
const picture = (): Street => bare(scene.dead.map((d) => ({ x: d.at[0], y: d.at[1], rags: d.rags, hair: d.hair, left: d.left })), nests);
/** The way they'd take there: by the streets, and wide of whatever they can see. */
function wayTo(s: Street, to: [number, number], pace: Pace = "walk"): Going {
  const way = keepClear(nav, findRoute(nav, s.people[0].x, s.people[0].y, ...to)!.pts, [
    ...s.dead.filter((d) => inSight(s, d)).map((d) => ({ x: d.x, y: d.y, ears: ears(d) })), ...s.nests.filter((n) => n.known && n.asleep).map((n) => ({ x: n.door[0], y: n.door[1], ears: R.throughWalls })),
  ]);
  return { walk: makeWalk(way, alongRoute(nav, way).slow), at: 0, pace };
}
/** Off they go, and nothing stops them but getting there or being caught. */
function go(s: Street, going: Going, each: (s: Street) => void = () => {}) {
  let at = 0, caught = false;
  for (let k = 0; k < 6000 && !caught && at < going.walk.total - 1e-6; k++) {
    const next = step(s, nav, { ...going, at });
    caught = next.happened.some((h) => h.is === "caught");
    s = next.street;
    at = next.at;
    each(s);
  }
  return { s, caught };
}
const after = (s: Street) => s.dead.filter((d) => d.mood === "after").length;

describe("out on foot", () => {
  it("is the agreed picture: five wandering in sight, and the choice on the way to the chemist: nobody, one, all", () => {
    const s = picture(), { tags, best } = choices(s, nav, wayTo(s, CHEMIST));
    expect(s.dead.filter((d) => inSight(s, d))).toHaveLength(5);
    expect(tags.map((t) => [t.pace, t.says, t.bad])).toEqual([["creep", "nobody hears", false], ["walk", "one hears", true], ["run", "they all hear", true]]);
    expect(best).toBe("creep");
  });
  it("keeps its word: creeping, they get there and nobody has heard", () => {
    const start = picture(), { s, caught } = go(start, wayTo(start, CHEMIST, "creep"));
    expect(caught).toBe(false);
    expect(Math.hypot(s.people[0].x - CHEMIST[0], s.people[0].y - CHEMIST[1])).toBeLessThan(0.05);
    expect([after(s), s.nests.some((n) => n.stirring > 0)]).toEqual([0, false]);
  });
  it("is the same every time", () => {
    const run = () => go(picture(), wayTo(picture(), CHEMIST, "run"));
    expect(run()).toEqual(run());
    expect(after(run().s) > 0 || run().caught).toBe(true);
  });
  it("walks on the string: nobody further behind than it reaches, and nobody pulled through a wall", () => {
    const start = bare([]);
    go(start, wayTo(start, [2500, 9262]), (s) => {
      const [a, b, c] = s.people;
      for (const [p, q] of [[a, b], [b, c]]) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(R.apart * 1.6);
      for (const p of s.people) expect(locate(nav, p.x, p.y)).toBeGreaterThanOrEqual(0);
    });
  });
  it("keeps off the pavement outside a door with some asleep behind it, if there's room", () => {
    const past: [number, number] = [2657.5, 9036], door = nests[0].door, near = (s: Street) => nearestOn(wayTo(s, past).walk.pts, ...door).d; // just past the chemist's door, close along the wall
    expect(near(bare([]))).toBeLessThan(R.heard.creep * R.throughWalls);
    expect(near(bare([], nests))).toBeGreaterThan(R.heard.walk * R.throughWalls);
  });
});

describe("noise", () => {
  const going = (pace: Pace): Going => ({ walk: makeWalk([lead.x, lead.y, lead.x + 1, lead.y - 1], []), at: 0, pace }), moods = (s: Street) => s.dead.map((d) => d.mood);
  it("carries as far as the pace says, and no further", () => {
    const near = { x: lead.x, y: lead.y - R.heard.walk + 1 }, off = { x: lead.x, y: lead.y - R.heard.walk - 2 };
    expect(moods(step(bare([near, off]), nav, going("walk")).street)).toEqual(["after", "wandering"]);
    expect(moods(step(bare([near, off]), nav, going("creep")).street)).toEqual(["wandering", "wandering"]);
    expect(moods(step(bare([near, off]), nav, going("run")).street)).toEqual(["after", "after"]);
  });
  it("isn't made by standing still, but they can still be bumped into", () => {
    const near = { x: lead.x, y: lead.y - R.bumps - 1 }, touching = { x: lead.x, y: lead.y - R.bumps + 1 };
    expect(moods(step(bare([near]), nav, null).street)).toEqual(["wandering"]);
    expect(moods(step(bare([touching]), nav, null).street)).toEqual(["after"]);
  });
  it("is never promised to be nobody's business when they'd walk right into one, however quietly they go", () => {
    const s = { ...bare([{ x: lead.x + 10, y: lead.y - 10 }]), loud: 0.3 }, line = [lead.x, lead.y, lead.x + 20, lead.y - 20];
    expect(whoHears(s, line, "creep").dead).toEqual([0]);
    expect(whoHears(s, line.map((v, i) => (i % 2 ? v + 12 : v)), "creep").dead).toEqual([]);
  });
  it("stirs the ones asleep indoors first, and wakes them if it goes on", () => {
    const s = bare([], [{ id: "n", called: "in there", door: [lead.x, lead.y - R.heard.run * R.throughWalls + 1], asleep: 3, known: true, stirring: 0 }]), once = step(s, nav, going("run"));
    expect(once.happened).toEqual([{ is: "stirred", nest: 0 }]);
    expect(once.street.nests[0].asleep).toBe(3);
    const twice = step(once.street, nav, { ...going("run"), at: once.at });
    expect(twice.happened).toEqual([{ is: "woken", nest: 0 }]);
    expect(twice.street.nests[0].asleep).toBe(0);
    expect(twice.street.dead).toHaveLength(3);
    expect(twice.street.dead.every((d) => d.inside && d.mood === "after")).toBe(true);
    // creeping past the same door does neither
    expect(step(s, nav, going("creep")).happened).toEqual([]);
  });
});

describe("being chased", () => {
  const hunted = (dx: number, dy: number) => bare([{ x: lead.x + dx, y: lead.y + dy, mood: "after", heard: [lead.x, lead.y], wait: 0 }]);
  it("ends the way the tags said it would, whichever they choose", () => {
    const ends = new Set<string>();
    for (const [dx, dy] of [[0, -14], [20, -12], [-9, 18], [30, 6]])
      for (const to of [[2500, 9262], [2612, 9095], CHEMIST, [2700, 8960]] as [number, number][])
        for (const pace of ["creep", "walk", "run"] as const) {
          const start = hunted(dx, dy), going = wayTo(start, to, pace), told = foretell(start, nav, going, pace).fate, { s, caught } = go(start, going);
          expect(caught ? "caught" : after(s) ? "still" : "lost", `${pace} to ${to} from ${dx},${dy}`).toBe(told);
          ends.add(told);
          const says = choices(start, nav, going).tags.find((t) => t.pace === pace)!;
          expect(says.says).toBe({ lost: "we lose it", home: "we get in", still: "still after us", caught: "it gets us" }[told]);
          expect(says.bad).toBe(told !== "lost");
        }
    expect([...ends].sort()).toEqual(["caught", "lost", "still"]);
  });
  it("is over once it has heard nothing for a while: it goes back to wandering where it is", () => {
    let s = bare([{ x: lead.x, y: lead.y - 30, mood: "after", heard: [lead.x, lead.y - 25], wait: 0 }]);
    for (let k = 0; k < 200 && s.dead[0].mood === "after"; k++) s = step(s, nav, null).street;
    expect(s.dead[0].mood).toBe("wandering");
    expect(Math.hypot(s.dead[0].spot[0] - lead.x, s.dead[0].spot[1] - (lead.y - 25))).toBeLessThan(2);
  });
});

describe("lines", () => {
  it("measures to the nearest place on a line", () => {
    expect(nearestOn([0, 0, 10, 0], 5, 3)).toEqual({ d: 3, x: 5, y: 0, at: 5 });
    expect(nearestOn([0, 0, 10, 0, 10, 10], 12, 9).at).toBeCloseTo(19, 9);
    expect(nearestOn([3, 4], 0, 0).d).toBe(5);
  });
  it("goes along a way and keeps what's left of it", () => {
    expect(goAlong(0, 0, [10, 0, 10, 10], 4)).toEqual({ x: 4, y: 0, way: [10, 0, 10, 10] });
    expect(goAlong(0, 0, [10, 0, 10, 10], 15)).toEqual({ x: 10, y: 5, way: [10, 10] });
    expect(goAlong(0, 0, [10, 0], 50)).toEqual({ x: 10, y: 0, way: [] });
  });
  it("pays the string out, and winds it in again when they turn back", () => {
    let s = [0, 0, 10, 0];
    for (let x = 11; x <= 30; x++) s = payOut(s, x, 0);
    expect(s).toEqual([0, 0, 30, 0]);
    for (let y = 1; y <= 10; y++) s = payOut(s, 30, y);
    expect(s).toEqual([0, 0, 30, 0, 30, 10]);
    for (let y = 9; y >= 0; y--) s = payOut(s, 30, y);
    for (let x = 29; x >= 5; x--) s = payOut(s, x, 0);
    expect(lengthOf(s)).toBeCloseTo(5, 6);
  });
  it("never leaves a loop in the string", () => {
    let s = [0, 0];
    for (let x = 1; x <= 20; x++) s = payOut(s, x, 0);
    for (let y = 1; y <= 10; y++) s = payOut(s, 20, y);
    for (let x = 19; x >= 10; x--) s = payOut(s, x, 10);
    for (let y = 9; y >= 0; y--) s = payOut(s, 10, y);
    expect(lengthOf(s)).toBeCloseTo(10, 0);
  });
});

describe("the words", () => {
  it("count plainly", () => {
    expect([hearing(0, 5), hearing(1, 5), hearing(1, 1), hearing(2, 5), hearing(2, 2), hearing(5, 5)]).toEqual(["nobody hears", "one hears", "one hears", "two hear", "both hear", "they all hear"]);
    expect([roughly(1), roughly(2), roughly(6), roughly(14)]).toEqual(["one", "one, maybe two", "five, maybe six", "thirteen, maybe fourteen"]);
  });
});
