import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { alongRoute, decodeNav, findRoute, locate, straightWay } from "../walk/nav";
import { makeWalk } from "../walk/walker";
import { keepClear } from "./clear";
import { goAlong, lengthOf, nearestOn, payOut } from "./lines";
import { choices, foretell, inSight, whoHears } from "./plan";
import { R, type Pace } from "./rules";
import { cooked, ears, hearsAt, inTheSun, kindOf, listensToday, step, sunKind, whereabouts, worth, type Dead, type Going, type Kind, type Nest, type Street } from "./street";
import scene from "./testing/on_foot.json";
import { beckon, clatter, comesAlone, trickFor } from "./tricks";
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

describe("the ones that aren't like the rest", () => {
  const going = (pace: Pace): Going => ({ walk: makeWalk([lead.x, lead.y, lead.x + 1, lead.y - 1], []), at: 0, pace }), moods = (s: Street) => s.dead.map((d) => d.mood), ear = { kind: "ear" as const, x: lead.x, y: lead.y - R.heard.walk - 8 };
  it("one that listens hears further than the rest, stays where it is, and sets the ones round it on you", () => {
    const by = { x: ear.x + 8, y: ear.y - 12 }, off = { x: ear.x, y: ear.y - R.kinds.ear.tells - 2 }, asleep = { x: ear.x - 6, y: ear.y - 14, mood: "asleep" as const }, s = bare([ear, by, off, asleep]), next = step(s, nav, going("walk"));
    expect(moods(next.street)).toEqual(["wandering", "after", "wandering", "asleep"]);
    expect(next.happened).toEqual([{ is: "heard", id: 1, woke: false }, { is: "told", id: 0, n: 1 }]);
    expect([next.street.dead[0].x, next.street.dead[0].y]).toEqual([ear.x, ear.y]);
    expect(next.street.dead[1].heard).toEqual([next.street.people[0].x, next.street.people[0].y]);
    // with nobody near to tell, nothing comes of it; and creeping, it hears nothing
    expect(step(bare([ear]), nav, going("walk")).happened).toEqual([]);
    expect(step(s, nav, going("creep")).happened).toEqual([]);
  });
  it("one that listens never stirs till somebody walks into it, and then it's like the rest", () => {
    let s = bare([ear]);
    for (let k = 0; k < 400; k++) s = step({ ...s, dead: s.dead.map((d) => ({ ...d, wait: 0 })) }, nav, null).street;
    expect([s.dead[0].x, s.dead[0].y]).toEqual([ear.x, ear.y]);
    expect(moods(step(bare([{ ...ear, y: lead.y - R.bumps + 1 }]), nav, null).street)).toEqual(["after"]);
  });
  it("is heard no further off than it could have been seen from, even in the dark", () => {
    // the last of three is two strings' length behind the one who's looking
    for (const pace of ["creep", "walk"] as const) expect(hearsAt({ kind: "ear", mood: "wandering" }, R.heard[pace] * 1.16)).toBeLessThan(R.sight * 0.62 - 2 * R.apart);
    for (const pace of ["creep", "walk", "run"] as const) expect(hearsAt({ kind: "ear", mood: "wandering" }, R.heard[pace])).toBeGreaterThanOrEqual(R.heard[pace]);
  });
  it("the tags say so beforehand, and count the ones it would call", () => {
    const s = bare([ear, { x: ear.x + 8, y: ear.y - 12 }]), { tags, best } = choices(s, nav, going("walk"));
    expect(tags.map((t) => [t.pace, t.says])).toEqual([["creep", "nobody hears"], ["walk", "calls the rest"], ["run", "calls the rest"]]);
    expect(best).toBe("creep");
    expect(whoHears(s, [lead.x, lead.y, lead.x + 1, lead.y - 1], "walk")).toMatchObject({ dead: [0, 1], told: [0] });
  });
  it("a quick one gains on you, and faster still after dark; a big one never does", () => {
    const gains = (kind: Dead["kind"], dark = false) => {
      let s: Street = { ...bare([{ kind, x: lead.x, y: lead.y - 40, mood: "after", heard: [lead.x, lead.y], wait: 0 }]), dark };
      for (let k = 0; k < 20; k++) s = step(s, nav, null).street;
      return 40 - Math.hypot(s.dead[0].x - lead.x, s.dead[0].y - lead.y);
    };
    expect(gains("quick")).toBeGreaterThan(gains(undefined) * 1.15);
    expect(gains("quick", true)).toBeGreaterThan(gains("quick") * 1.05);
    expect(gains("big")).toBeLessThan(gains(undefined) * 0.85);
    expect(gains(undefined, true)).toBeCloseTo(gains(undefined));
    // the quickest pace there is still outruns one by daylight
    expect(R.comes * R.kinds.quick.speed).toBeLessThan(R.speed.run);
  });
  it("are none of them about in the first days, and more of them the further on things get", () => {
    expect([0, 2].map((d) => R.kinds.many(d, 0))).toEqual([0, 0]);
    expect(R.kinds.many(8, 0)).toBeGreaterThan(0.3);
    expect(R.kinds.many(30, 0)).toBe(1);
    expect(R.kinds.many(300, 4)).toBeGreaterThan(2);
    const all = Array.from({ length: 1000 }, (_, k) => k / 1000), count = (more: number) => (["quick", "big"] as const).map((k) => all.filter((f) => kindOf(f, more) === k).length);
    expect(count(0)).toEqual([0, 0]);
    expect(count(1)).toEqual([40, 22]);
    // a different few of them listen each day, about as many as there should be
    const ears = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((day) => all.filter((f) => listensToday(f, day)));
    expect(ears.flat().length / 10).toBeGreaterThan(8);
    expect(ears.flat().length / 10).toBeLessThan(22);
    expect(ears[4].filter((f) => ears[5].includes(f) || ears[6].includes(f))).toEqual([]);
    expect(all.filter((f) => listensToday(f, 3, 0))).toEqual([]);
    expect([worth({ kind: "big" }), worth({ kind: undefined })]).toEqual([3, 1]);
  });
});

describe("the ones out in the sun", () => {
  // the longest clear run there is to where your people are stood
  const clear = (a: number) => {
    let r = 0;
    while (r < 160 && straightWay(nav, lead.x, lead.y, lead.x + Math.cos(a) * (r + 5), lead.y + Math.sin(a) * (r + 5))) r += 5;
    return r;
  };
  const way = Array.from({ length: 90 }, (_, k) => (k / 45) * Math.PI).sort((a, b) => clear(b) - clear(a))[0], OFF = 64;
  const behind = (kind: Kind | undefined, more: Partial<Dead> = {}): Partial<Dead> => ({ kind, x: lead.x + Math.cos(way) * OFF, y: lead.y + Math.sin(way) * OFF, mood: "after", heard: [lead.x, lead.y], wait: 0, takes: 0.7, ...more });
  /** How far each one's come in so many seconds, with your people stood still. */
  const comes = (kind: Kind | undefined, seconds: number, sun = 0, more: Partial<Dead> = {}) => {
    let s: Street = { ...bare([behind(kind, more)]), sun };
    for (let k = 0; k < seconds / R.tick; k++) s = step(s, nav, null).street;
    return { far: OFF - Math.hypot(s.dead[0].x - lead.x, s.dead[0].y - lead.y), is: s.dead[0].mood };
  };
  it("there's room to see them come", () => expect(clear(way)).toBeGreaterThan(OFF));
  it("one that's cooking is slower the later it gets, and then it drops and that's that till dark", () => {
    const by = [0, 0.3, 0.6].map((sun) => comes("slow", 2, sun).far);
    expect(by[0]).toBeCloseTo(comes(undefined, 2).far);
    expect(by[1]).toBeLessThan(by[0] * 0.8);
    expect(by[2]).toBeLessThan(by[1] * 0.8);
    expect(cooked({ kind: "slow", takes: 0.7 }, 0.35)).toBeCloseTo(0.5);
    let s: Street = { ...bare([{ kind: "slow", x: lead.x, y: lead.y - 14, takes: 0.7 }]), sun: 0.71 };
    s = step(s, nav, null).street;
    expect(s.dead[0].mood).toBe("down");
    // nothing wakes it: not running past, not one that listens, and it's no part of anybody's counting
    const run: Going = { walk: makeWalk([lead.x, lead.y, lead.x, lead.y - 10], []), at: 0, pace: "run" }, { tags } = choices(s, nav, run);
    expect(tags.map((t) => t.says)).toEqual(["nobody hears", "nobody hears", "nobody hears"]);
    for (let k = 0; k < 40; k++) s = step(s, nav, run).street;
    expect(s.dead[0].mood).toBe("down");
    const ear = { kind: "ear" as const, x: lead.x, y: lead.y - R.heard.walk - 8 }, told = step({ ...bare([ear, { kind: "slow", mood: "down", x: ear.x + 6, y: ear.y - 6, takes: 0.7 }]), sun: 0.8 }, nav, { ...run, pace: "walk" });
    expect(told.street.dead[1].mood).toBe("down");
  });
  it("it gets up when it's dark, but not under anybody's feet", () => {
    const dusk = (off: number) => {
      let s: Street = { ...bare([{ kind: "slow", mood: "down", x: lead.x, y: lead.y - off, wait: 5, takes: 0.7, hot: 0.4 }]), dark: true };
      for (let k = 0; k < 60; k++) s = step(s, nav, null).street;
      return s.dead[0];
    };
    expect(dusk(40)).toMatchObject({ mood: "wandering", hot: 0 });
    expect(dusk(12).mood).toBe("down");
  });
  it("runs itself into the ground after you, on a hot afternoon", () => {
    expect(comes("slow", 20, 0.55).is).toBe("down");
    expect(comes("slow", 20, 0).is).not.toBe("down");
  });
  it("one that burns is faster than anybody, for a few seconds, and then it's finished", () => {
    expect(R.comes * R.sun.burns.speed).toBeGreaterThan(R.speed.run * 1.3);
    expect(comes("burns", 2).far).toBeGreaterThan(comes("quick", 2).far * 1.4);
    expect(comes("burns", R.sun.burns.burst - 0.6).is).toBe("after");
    // it's sooner on a hot day
    const lasts = (sun: number) => {
      let s: Street = { ...bare([behind("burns")]), sun }, k = 0;
      for (; k < 60 && s.dead[0].mood !== "down"; k++) s = step(s, nav, null).street;
      return k * R.tick;
    };
    expect(lasts(0)).toBeCloseTo(R.sun.burns.burst, 0);
    expect(lasts(0.8)).toBeLessThan(lasts(0) * 0.8);
  });
  it("the tags know that one will drop before it gets there, and what to do about it", () => {
    const on = findRoute(nav, lead.x, lead.y, 2640, 8960)!.pts, going: Going = { walk: makeWalk(on, alongRoute(nav, on).slow), at: 0, pace: "run" };
    // well behind them, coming up the way they've come
    const s: Street = { ...bare([{ kind: "burns", x: people[2].x - 14, y: people[2].y + 20, mood: "after", heard: [people[2].x, people[2].y], wait: 0 }]), sun: 0.3 }, { tags, best } = choices(s, nav, going);
    expect(tags.find((t) => t.pace === "run")).toMatchObject({ says: "it drops first", bad: false });
    expect(tags.find((t) => t.pace === "creep")).toMatchObject({ says: "it gets us", bad: true });
    expect(best).toBe("run");
    const { s: end, caught } = go(s, going);
    expect([caught, end.dead[0].mood]).toEqual([false, "down"]);
  });
  it("one that's off somewhere is reckoned to be anywhere along its way", () => {
    const going: Going = { walk: makeWalk([lead.x, lead.y, lead.x, lead.y - 8], []), at: 0, pace: "creep" }, d = { kind: "walks" as const, x: lead.x - 20, y: lead.y - 14 };
    const still = bare([d]), off = bare([{ ...d, goal: [lead.x + 4, lead.y - 8] }]);
    expect(whereabouts(off.dead[0]).length).toBeGreaterThan(6);
    expect(whereabouts(one(1, { x: 5, y: 5, goal: [9, 9] }))).toEqual([[5, 5]]);
    expect(choices(still, nav, going).tags[0].says).toBe("nobody hears");
    expect(choices(off, nav, going).tags[0].says).toBe("one hears");
  });
  it("goes up and down a good deal further and faster than the rest shuffle about", () => {
    const roams = (kind?: Kind) => {
      const at = [lead.x + Math.cos(way) * OFF, lead.y + Math.sin(way) * OFF];
      let s = bare([{ kind, x: at[0], y: at[1], wait: 0 }]), most = 0;
      for (let k = 0; k < 900; k++) {
        s = step(s, nav, null).street;
        if (s.dead[0].mood === "wandering") most = Math.max(most, Math.hypot(s.dead[0].x - at[0], s.dead[0].y - at[1]));
      }
      return [most, s.dead[0].walked];
    };
    const [far, walked] = roams("walks"), [near, shuffled] = roams();
    expect(far).toBeGreaterThan(near * 1.5);
    expect(walked).toBeGreaterThan(shuffled * 3);
  });
  it("comes in the right numbers: none at first, more as it goes on, and the army ones only late", () => {
    const all = Array.from({ length: 1000 }, (_, k) => k / 1000), count = (more: number, stage: number) => (["slow", "walks", "burns", "hunts"] as const).map((k) => all.filter((f) => sunKind(f, more, stage) === k).length);
    expect(count(0, 5)).toEqual([0, 0, 0, 0]);
    expect(count(1, 0)).toEqual([80, 17, 17, 0]);
    expect(count(1, R.sun.hunts.from)[3]).toBe(6);
    expect(count(2, 4)[0]).toBeGreaterThan(count(1, 4)[0]);
    expect([undefined, "quick", "slow", "walks", "burns", "hunts"].map((k) => inTheSun(k as Kind))).toEqual([false, false, true, true, true, true]);
    expect(worth({ kind: "hunts" })).toBeGreaterThan(1);
    // never heard from further than they could be seen
    for (const pace of ["creep", "walk"] as const) expect(hearsAt({ kind: "hunts", mood: "wandering" }, R.heard[pace] * 1.16)).toBeLessThan(R.sight * 0.62 - 2 * R.apart);
  });
});

describe("doing something about them", () => {
  const to: [number, number] = [2700, 8960], along = (s: Street, u: number): [number, number] => {
    const way = wayTo(s, to).walk.pts, at = goAlong(way[0], way[1], way.slice(2), u);
    return [at.x, at.y];
  };
  it("is only offered when no way of going on is any good", () => {
    const s = bare([]);
    expect(trickFor(s, nav, wayTo(s, to))).toBe(null);
    expect(trickFor(picture(), nav, wayTo(picture(), CHEMIST))).toBe(null);
  });
  it("offers to put down one that's asleep, if that's the first thing in the way", () => {
    const [x, y] = along(bare([]), 22), s = bare([{ x, y, mood: "asleep" }]), straight: Going = { walk: makeWalk(findRoute(nav, lead.x, lead.y, ...to)!.pts, []), at: 0, pace: "walk" };
    expect(choices(s, nav, straight).best).toBe(null);
    expect(trickFor(s, nav, straight)).toEqual({ is: "put", id: 0 });
  });
  it("offers to throw something for one that's awake; it goes to look, clear of the way, and stays there", () => {
    let tried = 0;
    for (const u of [16, 22, 28, 34]) {
      const [x, y] = along(bare([]), u), s = bare([{ x, y }]), straight: Going = { walk: makeWalk(findRoute(nav, lead.x, lead.y, ...to)!.pts, []), at: 0, pace: "creep" }, t = trickFor(s, nav, straight);
      if (t?.is !== "throw") continue;
      tried++;
      expect(t.ids).toEqual([0]);
      let now = clatter(s, ...(t as { at: [number, number] }).at);
      expect(now.dead[0].mood).toBe("drawn");
      for (let k = 0; k < 400 && now.dead[0].mood === "drawn"; k++) now = step(now, nav, null).street;
      expect(now.dead[0].mood).toBe("wandering");
      const [ax, ay] = (t as { at: [number, number] }).at;
      expect(Math.hypot(now.dead[0].x - ax, now.dead[0].y - ay)).toBeLessThan(6);
      expect(choices(now, nav, straight).tags[0]).toMatchObject({ pace: "creep", says: "nobody hears", bad: false });
    }
    expect(tried).toBeGreaterThan(1);
  });
  it("offers to let one come when it's nearly on them and there's nowhere to throw anything", () => {
    // shut in between the walls either side: every way to throw is over somebody's head or no way at all
    const s = bare([{ x: lead.x + 6, y: lead.y - 5 }]), going: Going = { walk: makeWalk([lead.x, lead.y, lead.x + 12, lead.y - 10], []), at: 0, pace: "creep" }, t = trickFor(s, nav, going);
    expect(t).not.toBe(null);
    if (t!.is === "throw") expect(Math.hypot(t!.at[0] - lead.x, t!.at[1] - lead.y)).toBeGreaterThan(R.tricks.lands[0] - 1);
    else expect(t).toEqual({ is: "let", id: 0 });
  });
  it("calls one over only if it's by itself, and then only that one comes", () => {
    const at = along(bare([]), 30), it_ = { x: at[0], y: at[1] }, alone = bare([it_]);
    expect(comesAlone(alone, nav, alone.dead[0])).toBe(true);
    // not with another as near, nor with one that listens anywhere about, nor from a long way off, nor one that would tell the rest
    const other = along(alone, 24), two = bare([it_, { x: other[0], y: other[1] }]), ear = bare([it_, { x: other[0], y: other[1], kind: "ear" }]), off = along(alone, R.tricks.calls + 20), far = bare([{ x: off[0], y: off[1] }]), one = bare([{ ...it_, kind: "ear" }]);
    for (const s of [two, ear, far, one]) expect(comesAlone(s, nav, s.dead[0])).toBe(false);
    // one fast asleep a good way off sleeps on
    const asleep = bare([it_, { x: lead.x - 26, y: lead.y + 4, mood: "asleep" }]);
    expect(comesAlone(asleep, nav, asleep.dead[0])).toBe(true);
    let now = beckon(asleep, 0);
    for (let k = 0; k < 400 && Math.hypot(now.dead[0].x - lead.x, now.dead[0].y - lead.y) > R.tricks.reach; k++) now = step(now, nav, null).street;
    expect(Math.hypot(now.dead[0].x - lead.x, now.dead[0].y - lead.y)).toBeLessThanOrEqual(R.tricks.reach);
    expect(now.dead.map((d) => d.mood)).toEqual(["drawn", "asleep"]);
  });
  it("one that listens isn't taken in, but the rest are, and it passes the word", () => {
    const s = bare([{ x: lead.x + 20, y: lead.y - 20, kind: "ear" }, { x: lead.x + 24, y: lead.y - 14 }, { x: lead.x + 20, y: lead.y - 20 - R.tricks.clatter - 6 }]), now = clatter(s, lead.x + 20, lead.y - 12);
    expect(now.dead.map((d) => d.mood)).toEqual(["wandering", "drawn", "drawn"]);
  });
  it("on the way there, they still notice anybody who makes a noise", () => {
    const s = clatter(bare([{ x: lead.x + 12, y: lead.y - 8 }]), lead.x + 20, lead.y - 16), going: Going = { walk: makeWalk([lead.x, lead.y, lead.x - 6, lead.y + 1], []), at: 0, pace: "walk" };
    expect(step(s, nav, going).street.dead[0].mood).toBe("after");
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
