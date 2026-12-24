import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodeNav, locate } from "../walk/nav";
import { makeWalk } from "../walk/walker";
import { act, seen, tick, type Game } from "./game";
import { goAlong, lengthOf, nearestOn, payOut } from "./lines";
import { openingScene } from "./opening";
import { choices, foretell } from "./plan";
import { R } from "./rules";
import { step, type Dead, type Going, type Street } from "./street";
import { hearing, roughly } from "./words";

// the real map the game plays on: these are the promises of the agreed picture (art/ui/on_foot.png)
const nav = decodeNav(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz"))));
const fresh = () => openingScene(nav);
const opening = fresh();
const CHEMIST = { x: 2653, y: 9043.7 };
const toChemist = act(opening, nav, { do: "tap", ...CHEMIST }, fresh);

/** Run until the clock stops, or give up after so many steps. */
function run(g: Game, most = 4000): Game {
  for (let k = 0; k < most && (g.mode === "walking" || g.mode === "waiting"); k++) g = tick(g, nav);
  return g;
}

/** A street with only your people and the dead named, for trying one thing at a time. */
function bare(dead: Partial<Dead>[]): Street {
  const like = opening.street.dead[0];
  return { ...opening.street, nests: [], dead: dead.map((d, i) => ({ ...like, id: i, wait: 1000, ...d, spot: [d.x ?? like.x, d.y ?? like.y] })) };
}

describe("the opening", () => {
  it("is the agreed picture: five wandering in sight, the hall known, six heard asleep in the chemist", () => {
    expect(opening.street.dead.filter((d) => seen(opening.street, d))).toHaveLength(5);
    expect(opening.street.nests.map((n) => [n.id, n.asleep, n.known])).toEqual([["chemist", 6, true], ["hall", 14, true]]);
    expect(opening.said).toEqual({ line: "asleep", who: "wen", says: "There are more asleep in the chemist. I can hear five, maybe six." });
    expect(opening.mode).toBe("still");
  });

  it("offers the choice in the picture on the way to the chemist: nobody, one, all", () => {
    expect(toChemist.mode).toBe("choosing");
    expect(toChemist.tags!.map((t) => [t.pace, t.says, t.bad])).toEqual([["creep", "nobody hears", false], ["walk", "one hears", true], ["run", "they all hear", true]]);
    expect(toChemist.best).toBe("creep");
  });

  it("keeps its word: creeping, they get to the chemist and nobody has heard", () => {
    const there = run(act(toChemist, nav, { do: "choose", pace: "creep" }, fresh));
    expect(there.mode).toBe("still");
    expect(Math.hypot(there.street.people[0].x - CHEMIST.x, there.street.people[0].y - CHEMIST.y)).toBeLessThan(0.05);
    expect(there.street.dead.every((d) => d.mood === "wandering")).toBe(true);
    expect(there.street.nests.every((n) => n.stirring === 0)).toBe(true);
  });

  it("stops everything when one hears", () => {
    const heard = run(act(toChemist, nav, { do: "choose", pace: "walk" }, fresh));
    expect(heard.mode).toBe("choosing");
    expect(heard.said!.says).toBe("That one’s heard us.");
    expect(heard.street.dead.filter((d) => d.mood === "after")).toHaveLength(1);
  });

  it("is the same every time", () => {
    expect(fresh()).toEqual(opening);
    const again = run(act(act(fresh(), nav, { do: "tap", ...CHEMIST }, fresh), nav, { do: "choose", pace: "run" }, fresh));
    expect(run(act(toChemist, nav, { do: "choose", pace: "run" }, fresh))).toEqual(again);
  });

  it("puts every wanderer on the walking map, and none beside the way they came", () => {
    for (const d of opening.street.dead) expect(locate(nav, d.x, d.y)).toBeGreaterThanOrEqual(0);
    for (const d of opening.street.dead.slice(5)) expect(nearestOn(opening.string, d.x, d.y).d).toBeGreaterThanOrEqual(R.byDay.clearOfWay);
  });
});

describe("the clock", () => {
  it("waits while nobody's doing anything", () => {
    expect(tick(opening, nav)).toBe(opening);
    expect(tick(toChemist, nav)).toBe(toChemist);
  });

  it("stops short of dusk, until night is built", () => {
    let s: Street = { ...opening.street, clock: R.holdsAt - R.tick / 7200 };
    for (let k = 0; k < 3; k++) s = step(s, nav, null).street;
    expect(s.clock).toBe(R.holdsAt);
  });

  it("runs while they walk or while you wait", () => {
    const waited = tick(act(opening, nav, { do: "wait" }, fresh), nav);
    expect(waited.street.clock).toBeCloseTo(opening.street.clock + R.tick / 3600, 9);
    expect(act(waited, nav, { do: "stop" }, fresh).mode).toBe("still");
  });
});

describe("noise", () => {
  const people = opening.street.people, lead = people[0];
  const going = (pace: Going["pace"]): Going => ({ walk: makeWalk([lead.x, lead.y, lead.x + 1, lead.y - 1], []), at: 0, pace });
  const moods = (s: Street) => s.dead.map((d) => d.mood);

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

  it("stirs the ones asleep indoors first, and wakes them if it goes on", () => {
    const door: [number, number] = [lead.x, lead.y - R.heard.run * R.throughWalls + 1];
    const s: Street = { ...bare([]), nests: [{ id: "n", called: "in there", door, asleep: 3, known: true, stirring: 0 }] };
    const one = step(s, nav, going("run"));
    expect(one.happened).toEqual([{ is: "stirred", nest: 0 }]);
    expect(one.street.nests[0].asleep).toBe(3);
    const two = step(one.street, nav, { ...going("run"), at: one.at });
    expect(two.happened).toEqual([{ is: "woken", nest: 0 }]);
    expect(two.street.nests[0].asleep).toBe(0);
    expect(two.street.dead).toHaveLength(3);
    expect(two.street.dead.every((d) => d.inside && d.mood === "after")).toBe(true);
    // creeping past the same door does neither
    expect(step(s, nav, going("creep")).happened).toEqual([]);
  });
});

describe("being chased", () => {
  it("ends the way the tags said it would, whichever they choose", () => {
    const heard = run(act(toChemist, nav, { do: "choose", pace: "walk" }, fresh));
    const words = new Set<string>();
    for (const [x, y] of [[2500, 9262], [2612, 9095], [2653, 9043.7], [2700, 8960]]) {
      const ask = act(heard, nav, { do: "tap", x, y }, fresh);
      for (const tag of ask.tags!) {
        const end = run(act(ask, nav, { do: "choose", pace: tag.pace }, fresh));
        const after = end.street.dead.filter((d) => d.mood === "after").length;
        words.add(tag.says);
        expect(end.mode === "caught" ? "caught" : after > 0 ? "still" : "lost", `${tag.pace} to ${x}, ${y}`)
          .toBe(tag.says.endsWith("us") ? (tag.says === "still after us" ? "still" : "caught") : "lost");
        expect(tag.bad).toBe(!tag.says.startsWith("we lose"));
      }
    }
    // and between them, those ways end in all three
    expect([...words].filter((w) => !["we lose it", "we lose them", "still after us", "it gets us", "they get us"].includes(w))).toEqual([]);
    expect([...words].some((w) => w.startsWith("we lose")) && words.has("still after us") && [...words].some((w) => w.endsWith("us") && w !== "still after us")).toBe(true);
  });

  it("always says when that way is no good, and going home gets them out of it", () => {
    for (const pace of ["walk", "run"] as const) {
      const heard = run(act(toChemist, nav, { do: "choose", pace }, fresh));
      expect(heard.best).toBeNull();
      expect(heard.said!.and).toBe("That way’s no good.");
      const back = act(heard, nav, { do: "home" }, fresh);
      expect(back.best).not.toBeNull();
      expect(back.said!.and).toBeUndefined();
      const gone = run(act(back, nav, { do: "choose", pace: back.best! }, fresh));
      expect(gone.street.dead.some((d) => d.mood === "after")).toBe(false);
      expect(gone.mode).toBe("still");
    }
  });

  it("can be slipped quietly: creeping back the way they came, it loses them", () => {
    const heard = run(act(toChemist, nav, { do: "choose", pace: "walk" }, fresh));
    const away = act(heard, nav, { do: "tap", x: 2500, y: 9262 }, fresh);
    expect(away.best).toBe("creep");
    const gone = run(act(away, nav, { do: "choose", pace: "creep" }, fresh));
    expect(gone.mode).toBe("still");
    expect(gone.street.dead.some((d) => d.mood === "after")).toBe(false);
  });

  it("ends badly if they stay for it", () => {
    const heard = run(act(toChemist, nav, { do: "choose", pace: "walk" }, fresh));
    const got = run(act(heard, nav, { do: "choose", pace: "creep" }, fresh));
    expect(got.mode).toBe("caught");
    expect(got.said!.line).toBe("caught");
    expect(act(got, nav, { do: "tap", ...CHEMIST }, fresh)).toBe(got);
    expect(act(got, nav, { do: "again" }, fresh)).toEqual(opening);
  });

  it("is over once it has heard nothing for a while: it goes back to wandering where it is", () => {
    const lead = opening.street.people[0];
    let s = bare([{ x: lead.x, y: lead.y - 30, mood: "after", heard: [lead.x, lead.y - 25], wait: 0 }]);
    for (let k = 0; k < 200 && s.dead[0].mood === "after"; k++) s = step(s, nav, null).street;
    expect(s.dead[0].mood).toBe("wandering");
    expect(Math.hypot(s.dead[0].spot[0] - lead.x, s.dead[0].spot[1] - (lead.y - 25))).toBeLessThan(2);
  });

  it("is foretold by the very same rules", () => {
    const heard = run(act(toChemist, nav, { do: "choose", pace: "walk" }, fresh));
    const told = foretell(heard.street, nav, heard.order!.going, "run");
    const tag = choices(heard.street, nav, heard.order!.going).tags[2];
    expect({ lost: "we lose it", still: "still after us", caught: "it gets us" }[told.fate]).toBe(tag.says);
  });
});

describe("when there's no quiet way on", () => {
  it("whoever's leading says so, and that it might move", () => {
    const lead = opening.street.people[0], quiet: Game = { ...opening, said: null };
    // one stands right beside them, asleep on its feet: whichever way they go, it hears
    const g: Game = { ...quiet, street: bare([{ x: lead.x + 3.5, y: lead.y }]) };
    const ask = act(g, nav, { do: "tap", x: 2500, y: 9262 }, fresh);
    expect(ask.best).toBeNull();
    expect([ask.said!.says, ask.said!.and]).toEqual(["There’s no quiet way past that one.", "It might move on."]);
    // it does; the next way they're shown is quiet, and nobody says it isn't
    const moved = act({ ...ask, street: bare([{ x: lead.x + 40, y: lead.y - 40 }]) }, nav, { do: "ask", x: 2500, y: 9262 }, fresh);
    expect([moved.best, moved.said]).toEqual(["run", null]);
    // with room to go round, nothing needs saying
    const clear: Game = { ...quiet, street: bare([{ x: lead.x + 40, y: lead.y - 40 }]) };
    expect(act(clear, nav, { do: "tap", x: 2500, y: 9262 }, fresh).said).toBeNull();
  });
});

describe("the group", () => {
  it("walks on the string: nobody further behind than it reaches, and nobody pulled through a wall", () => {
    let g = act(act(opening, nav, { do: "ask", x: 2500, y: 9262 }, fresh), nav, { do: "choose", pace: "walk" }, fresh);
    for (let k = 0; k < 2000 && g.mode === "walking"; k++) {
      g = tick(g, nav);
      const [a, b, c] = g.street.people;
      for (const [p, q] of [[a, b], [b, c]]) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(R.apart * 1.6);
      for (const p of g.street.people) expect(locate(nav, p.x, p.y)).toBeGreaterThanOrEqual(0);
    }
    expect(g.mode).not.toBe("walking");
  });

  it("keeps off the pavement outside a door with some asleep behind it, if there's room", () => {
    const [x, y] = [2657.5, 9036]; // just past the chemist's door, close along the wall
    const empty: Game = { ...opening, street: bare([]) }, asleep: Game = { ...empty, street: { ...empty.street, nests: opening.street.nests } };
    const door = opening.street.nests[0].door, near = (g: Game) => nearestOn(act(g, nav, { do: "ask", x, y }, fresh).order!.going.walk.pts, ...door).d;
    expect(near(empty)).toBeLessThan(R.heard.creep * R.throughWalls);
    expect(near(asleep)).toBeGreaterThan(R.heard.walk * R.throughWalls);
  });

  it("goes home along the way it came", () => {
    let g = act(opening, nav, { do: "home" }, fresh);
    if (g.mode === "choosing") g = act(g, nav, { do: "choose", pace: "creep" }, fresh);
    const pts = g.order!.going.walk.pts;
    expect(pts.slice(-2)).toEqual([2175, 9132]);
    for (let i = 0; i < pts.length; i += 2) expect(Math.min(nearestOn(opening.string, pts[i], pts[i + 1]).d, ...opening.street.people.map((p) => Math.hypot(p.x - pts[i], p.y - pts[i + 1])))).toBeLessThan(0.5);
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
