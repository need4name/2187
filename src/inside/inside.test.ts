import { describe, expect, it } from "vitest";
import { hashSeed, makeRng } from "../lineage/rng";
import { KINDS, N, PLACE, PLACES } from "../world/content";
import { sum } from "../world/dice";
import { likeOf } from "../world/camps";
import { ours } from "../world/people";
import { newWorld } from "../world/start";
import { send } from "../world/trips";
import { GOODS, type World } from "../world/types";
import { Own, playOut, type Manner } from "./bot";
import { lying } from "../world/calendar";
import { beside, between, doorIs, gridOf, OPEN, reach, sees, SHUT, sides, sound, WALL } from "./floor";
import { getOut, give, offersAt } from "./offers";
import { layOut, spots } from "./plans";
import { about, comeOut, goInside, guardSees, here, I, noise, outdoors, roundAhead, sight, standing, turn, underSky, wayTo, watched } from "./rules";
import { overTheWall, raided } from "./raid";
import type { Inside } from "./types";

const plan = (id: string, seed = 1) => {
  const p = PLACE[id], k = KINDS[p.kind];
  return layOut({ kind: p.kind, floor: k.floor, lock: k.lock }, p.long, p.wide, makeRng(hashSeed(seed, `inside:${id}`)));
};
/** A group of three, just arrived somewhere on day nine. */
function there(id: string, o: { seed?: number; hour?: number; why?: string; n?: number } = {}): World {
  const w = newWorld({ seed: o.seed ?? 7, hard: 1, chipped: false });
  w.t = 24 * 9 + (o.hour ?? 12);
  const who = ours(w).filter((p) => p.id !== "nell" && p.id !== "bea").slice(0, o.n ?? 3).map((p) => p.id);
  send(w, { to: { kind: "place", id, at: PLACE[id].stand }, people: who, why: (o.why ?? "medicine") as never, how: "quietly", trouble: "call" });
  goInside(w, w.parties[0]);
  return w;
}
/** Everything that has to be true of a floor after every single turn. */
function sound_(i: Inside) {
  const g = gridOf(i), at = [...about(i).map((m) => m.at), ...standing(i).map((o) => o.at)];
  expect(new Set(at).size).toBe(at.length);
  for (const t of at) expect(g.solid[t]).toBe(0);
  for (const p of i.piles) expect(p.much).toBeGreaterThanOrEqual(0);
}

describe("what buildings are like inside", () => {
  it("lets everybody get everywhere, in all of them", () => {
    for (const p of PLACES)
      for (let seed = 0; seed < 8; seed++) {
        const l = plan(p.id, seed), g = gridOf(l), { far } = reach(g, [l.start], (_a, b, what) => (what === WALL || g.solid[b] ? Infinity : 1));
        for (let t = 0; t < far.length; t++) if (!g.solid[t] && l.room[t] >= 0 && !(l.room[t] === 1 && !l.round)) expect(far[t], `${p.id} ${seed} tile ${t}`).toBeLessThan(Infinity);
        for (const good of Object.keys(KINDS[p.kind].stock)) expect(spots(l, good as never, new Set()).length, `${p.id} has nowhere for ${good}`).toBeGreaterThan(0);
        expect(l.w).toBeLessThanOrEqual(11);
        expect(l.h).toBeLessThanOrEqual(17);
      }
  });
  it("is the same building every time you go", () => {
    expect(plan("chemist")).toEqual(plan("chemist"));
    expect(plan("chemist", 2)).not.toEqual(plan("chemist", 3));
  });
  it("muffles a noise through doors and walls, and carries it across open floor", () => {
    const l = plan("bank"), g = gridOf(l), far = sound(g, l.start, 40), door = l.doors.find((d) => d.a === l.start || d.b === l.start)!, inner = door.a === l.start ? door.b : door.a;
    expect(far[l.start]).toBe(0);
    expect(far[inner]).toBeCloseTo(3.4, 1);
    door.open = true;
    expect(sound(gridOf(l), l.start, 40)[inner]).toBe(1);
  });
  it("sees over a counter but not through a wall or a shut door", () => {
    const l = plan("chemist"), g = gridOf(l);
    for (let a = 0; a < l.room.length; a++) for (const b of sides(g, a)) {
      const what = between(g, a, b);
      if (what === WALL || what === SHUT) expect(sees(g, a, b)).toBe(false);
      if (what === OPEN) expect(sees(g, a, b)).toBe(true);
    }
  });
});

describe("going through one", () => {
  it("comes out the same from the same start", () => {
    const go = () => {
      const w = there("surgery_perry");
      playOut(w, new Own("careful"));
      return JSON.stringify([comeOut(w), w.places.surgery_perry, w.dice]);
    };
    expect(go()).toBe(go());
  });
  it("always ends, and nothing's ever made out of nothing, however it's played", () => {
    for (const manner of ["careful", "careless", "monkey"] as Manner[])
      for (let k = 0; k < 40; k++) {
        const id = PLACES[(k * 7 + manner.length) % PLACES.length].id, w = there(id, { seed: k + 1, hour: k % 2 ? 23 : 11, why: KINDS[PLACE[id].kind].gives[0], n: 1 + (k % 4) }), i = w.inside!;
        const on = () => Object.fromEntries(GOODS.map((g) => [g, sum(i.piles.filter((p) => p.of === g).map((p) => p.much)) + sum(i.mates.map((m) => m.bag.goods[g] ?? 0))])), first = on(), left = { ...w.places[id].left }, asleep = w.places[id].asleep;
        const n = playOut(w, new Own(manner, makeRng(k)), () => sound_(i));
        expect(i.over, `${id} ${manner} ${k}`).toBe(true);
        expect(n).toBeLessThan(700);
        expect(on()).toEqual(first);
        const { search, chased } = comeOut(w);
        expect(w.inside).toBeNull();
        for (const g of GOODS) {
          expect(search.got[g]).toBeGreaterThanOrEqual(0);
          expect(Math.round(((left[g] ?? 0) - (w.places[id].left[g] ?? 0)) * 100)).toBe(Math.round(search.got[g] * 100));
        }
        expect(w.places[id].asleep).toBe(asleep - i.killed - chased);
        for (const m of i.mates) expect(weighsLess(w, i, m.who)).toBe(true);
      }
  });
  const weighsLess = (w: World, i: Inside, who: string) => {
    const m = i.mates.find((q) => q.who === who)!;
    return sum(GOODS.map((g) => (m.bag.goods[g] ?? 0) * N.heavy[g])) <= (N.carry + 12 * N.carryStrength) * I.bag + 2 && !!w.people[who];
  };
  it("can always be left, from anywhere, at any moment", () => {
    for (let k = 0; k < 24; k++) {
      const id = PLACES[(k * 11) % PLACES.length].id, w = there(id, { seed: k + 3 }), i = w.inside!, own = new Own("careless", makeRng(k));
      own.think(w);
      for (let n = 0; n < 10 + k * 3 && !i.over; n++) {
        turn(w);
        if (!i.mates.some((m) => m.way.length || m.job)) own.think(w);
      }
      if (i.over || standing(i).some((o) => o.is === 3)) continue;
      const o = getOut(w, "creep");
      expect(o, `${id} ${k}`).toBeTruthy();
      give(w, o!);
      for (let n = 0; n < 160 && !i.over; n++) {
        turn(w);
        if (!i.over && !here(i).some((m) => m.way.length || m.job)) give(w, getOut(w, "run")!);
      }
      expect(i.over, `${id} ${k}`).toBe(true);
    }
  });
  it("goes on from exactly where it was, put away half way through", () => {
    const w = there("food_hanover", { why: "food" }), own = new Own("careless", makeRng(1));
    own.think(w);
    for (let n = 0; n < 9; n++) turn(w);
    const w2 = JSON.parse(JSON.stringify(w)) as World;
    for (let n = 0; n < 9; n++) {
      turn(w);
      turn(w2);
    }
    expect(JSON.stringify(w2)).toBe(JSON.stringify(w));
  });
});

describe("who hears", () => {
  it("wakes what's near, stirs what's further off, and leaves the rest asleep", () => {
    const w = there("food_hanover", { why: "food" }), i = w.inside!, g = gridOf(i), at = i.room.findIndex((q, t) => q === 2 && !g.solid[t]);
    i.others = [];
    const far = sound(g, at, 60), put = (d: number, id: number) => {
      const t = [...far.keys()].filter((z) => far[z] >= d && far[z] < d + 1 && !g.solid[z] && !outdoors(i, z) && !i.others.some((o) => o.at === z))[0];
      i.others.push({ id, at: t, was: t, trail: [], is: 0, kind: "", hp: 1, calm: 0, goal: null, prey: null, round: [], leg: 0, face: 2, left: false, rags: 0, hair: 0, seen: true, down: false });
    };
    put(3, 1);
    put(7, 2);
    put(12, 3);
    noise(i, at, 9);
    expect(i.others.map((o) => o.is)).toEqual([2, 1, 0]);
  });
  it("keeps its promises: what a tag says will hear, hears", () => {
    let tried = 0;
    for (let k = 0; k < 30; k++) {
      const id = ["food_hanover", "surgery_perry", "chemist", "pub_high", "store"][k % 5], w = there(id, { seed: 20 + k, why: "food" }), i = w.inside!;
      i.seen = i.seen.map(() => 1);
      for (const o of i.others) o.seen = true;
      for (const d of i.doors) if (d.lock < 90) d.lock = 0;
      const t = i.piles[k % i.piles.length]?.at;
      if (t === undefined) continue;
      const o = offersAt(w, t, null).find((q) => q.id === (k % 2 ? "fill" : "grab"));
      if (!o || o.told.close) continue;
      const before = i.others.map((q) => q.is);
      give(w, o);
      tried++;
      // one turn at a time, until it's done or something they'd have to be near for has happened
      const woke = i.others.filter((q, z) => before[z] < 2 && q.is >= 2).length;
      expect(woke).toBe(0);
      let felt = false;
      for (let n = 0; n < o.told.turns; n++) {
        turn(w);
        if (i.others.some((q) => i.mates.some((m) => Math.hypot((q.at % i.w) - (m.at % i.w), ((q.at / i.w) | 0) - ((m.at / i.w) | 0)) <= I.warmth) || q.is === 3)) felt = true;
      }
      if (!felt) expect(i.others.filter((q, z) => before[z] < 2 && q.is >= 2).length).toBe(o.told.wakes);
    }
    expect(tried).toBeGreaterThan(10);
  });
});

describe("doors", () => {
  it("lets nobody through a locked one until somebody's seen to it", () => {
    const w = there("chemist"), i = w.inside!, inner = i.room.findIndex((q) => q === 2), door = i.doors.find((d) => outdoors(i, d.b) && i.room[d.b] === 0)!;
    expect(door.lock).toBeGreaterThan(0);
    expect(wayTo(i, i.mates[0].at, inner)).toBeNull();
    const o = offersAt(w, inner, null);
    expect(o.map((q) => q.id)).toContain("pick");
    give(w, o.find((q) => q.id === "pick")!);
    for (let n = 0; n < 12 && !doorIs(door); n++) turn(w);
    expect(doorIs(door)).toBe(true);
    expect(wayTo(i, i.mates[0].at, inner)).not.toBeNull();
  });
  it("holds them for a while, and no longer", () => {
    const w = there("chemist"), i = w.inside!, store = i.rooms.findIndex((r) => r.name === "the dispensary"), door = i.doors.find((d) => i.room[d.a] === store && i.room[d.b] === 2)!, g = gridOf(i);
    door.lock = 0;
    door.hold = 3;
    i.others = [{ id: 1, at: door.a, was: door.a, trail: [], is: 3, kind: "", hp: 1, calm: 7, goal: door.b, prey: i.mates[0].who, round: [], leg: 0, face: 2, left: false, rags: 0, hair: 0, seen: true, down: false }];
    i.mates.forEach((m, k) => (m.at = door.b + i.w * 1 + k * 0 + (k ? k : 0)));
    expect(beside(g, door.a, door.b)).toBe(false);
    let n = 0;
    for (; n < 10 && !door.gone; n++) turn(w);
    expect(n).toBe(3);
  });
});

describe("over somebody else's wall", () => {
  const raid = (camp: string, seed: number, hour = 1) => {
    const w = newWorld({ seed, hard: 1, chipped: false });
    w.t = 24 * 9 + hour;
    const g = send(w, { to: { kind: "camp", id: camp, at: [0, 0] }, people: ours(w).filter((p) => p.id !== "nell" && p.id !== "bea").slice(0, 3).map((p) => p.id), why: "raid", how: "quietly", trouble: "call" })!;
    g.state = "there";
    overTheWall(w, g);
    return { w, g, i: w.inside! };
  };
  const CAMPS = ["close", "pool", "station", "baths", "chapel", "glass"];
  it("takes what they take from what the others really have, and always ends", () => {
    let away = 0, seen = 0;
    for (const id of CAMPS) for (let seed = 1; seed <= 4; seed++) for (const manner of ["careful", "careless", "monkey"] as const) {
      const { w, g, i } = raid(id, seed, seed % 2 ? 1 : 13), c = w.camps[id], had = { ...c.stores }, like = likeOf(w, id), people = c.people;
      expect(playOut(w, new Own(manner, makeRng(seed)), () => sound_(i))).toBeLessThan(700);
      const spotted = i.spotted.slice(), down = i.others.filter((o) => o.down).length, { search } = comeOut(w);
      raided(w, g, search, spotted, down);
      for (const k of GOODS) expect(c.stores[k] + search.got[k]).toBeCloseTo(had[k], 5);
      expect(c.people).toBeLessThanOrEqual(people);
      expect(c.people).toBeGreaterThanOrEqual(0);
      if (spotted.length) {
        seen++;
        expect(likeOf(w, id)).toBeLessThan(like - 10);
      } else away++;
      expect(w.inside).toBeNull();
    }
    expect(seen).toBeGreaterThan(5);
    expect(away).toBeGreaterThan(2);
  });
  it("can be learnt by watching: a round's the same every time, and what's marked as watched is what they see", () => {
    let turns = 0;
    for (const id of CAMPS) {
      const { w, i } = raid(id, 3, 13), on = standing(i).filter((o) => o.round.length), rooms = on.map((o) => new Set(roundAhead(i, o, 40).map((s) => i.room[s.at]))), alone = on.filter((_, a) => rooms.every((z, b) => a === b || ![...z].some((r) => rooms[a].has(r)))), said = alone.map((o) => roundAhead(i, o, 40));
      for (let k = 0; k < 40; k++) {
        turn(w);
        if (i.spotted.length || standing(i).some((o) => o.is > 1)) break;
        alone.forEach((o, n) => expect([o.at, o.face], `${id} ${k}`).toEqual([said[n][k].at, said[n][k].face]));
        turns++;
        const g = gridOf(i), lit = new Set(watched(i));
        for (const o of standing(i).filter((q) => q.seen && q.is === 1)) for (let t = 0; t < i.w * i.h; t++) if (i.room[t] >= 0 && !g.solid[t] && guardSees(i, g, o, t, true)) expect(lit.has(t)).toBe(true);
      }
    }
    expect(turns).toBeGreaterThan(100);
  });
  it("has guards with keys, who shut their doors after them, and go and see about one that's stood open", () => {
    let through = 0, ajar = 0, shut = 0;
    for (const id of CAMPS) for (let seed = 1; seed <= 3; seed++) {
      const { w, i } = raid(id, seed), kept = i.doors.filter((d) => d.kept);
      expect(kept.length).toBeGreaterThan(1);
      // nobody of yours does anything: every one of them stays locked, whoever goes through
      for (let k = 0; k < 45; k++) through += turn(w).filter((b) => b.is === "through").length;
      expect(kept.every((d) => !d.open && d.lock > 0)).toBe(true);
      expect(i.spotted).toEqual([]);
      // and now the one between the yard and the store, stood wide open
      const d = kept.find((q) => i.rooms[i.room[q.a]].name === "the store" && i.rooms[i.room[q.b]].name === "their yard")!;
      Object.assign(d, { open: true, lock: 0 });
      for (let k = 0; k < 60 && d.open; k++) ajar += turn(w).filter((b) => b.is === "ajar").length;
      shut += d.open ? 0 : 1;
    }
    expect(through).toBeGreaterThan(10);
    expect(ajar).toBeGreaterThan(10);
    expect(shut).toBeGreaterThan(14);
  });
  it("is pulled to behind the last of yours, if they're creeping, and left swinging if they aren't", () => {
    for (const pace of ["creep", "walk"] as const) {
      const { w, i } = raid("close", 5), gate = i.doors.find((d) => i.rooms[i.room[d.b]].name === "the street")!;
      i.others.forEach((o) => (o.down = true));
      Object.assign(gate, { lock: 0 });
      i.mates.forEach((m, k) => Object.assign(m, { pace, way: wayTo(i, m.at, gate.a - i.w - 1 + k) }));
      let most = 0;
      for (let k = 0; k < 24 && i.mates.some((m) => m.way.length); k++) {
        turn(w);
        if (gate.open) most++;
        else if (most) expect(i.mates.every((m) => m.at <= gate.a)).toBe(true); // never in anybody's face
      }
      expect(most).toBeGreaterThan(0);
      expect(gate.open).toBe(pace !== "creep");
    }
  });
  it("can be heard through a door by anybody stood up against it", () => {
    let heard = 0;
    for (const id of CAMPS) for (let seed = 1; seed <= 3; seed++) {
      const { w, i } = raid(id, seed, 13), rear = i.doors.find((d) => i.rooms[i.room[d.a]].name === "round the back")!;
      for (const o of i.others) o.seen = false;
      i.mates[0].at = rear.a;
      const l = turn(w).filter((b) => b.is === "heard");
      for (const b of l) {
        const o = i.others.find((q) => q.id === b.id)!;
        expect(o.seen).toBe(true);
        expect(i.rooms[i.room[o.at]].name).toBe("the store");
        expect(sight(i)[o.at]).toBe(0);
      }
      heard += l.length;
    }
    expect(heard).toBeGreaterThan(5);
  });
  it("is easier not to be seen at in bad weather, out of doors, and it's no odds inside", () => {
    let less = 0;
    for (const id of CAMPS) {
      const { i } = raid(id, 3, 13), g = gridOf(i), all = (far: number) => {
        i.far = far;
        const out = new Set<number>();
        for (const o of standing(i).filter((q) => q.kind === "guard")) for (let t = 0; t < i.w * i.h; t++) if (!g.solid[t] && guardSees(i, g, o, t)) out.add(t * 100 + o.id);
        return out;
      }, clear = all(1), dust = all(0.42);
      for (const k of dust) expect(clear.has(k)).toBe(true);
      for (const k of clear) if (!dust.has(k)) {
        less++;
        expect(underSky(i, Math.floor(k / 100)) || underSky(i, i.others.find((o) => o.id === k % 100)!.at)).toBe(true);
      }
    }
    expect(less).toBeGreaterThan(20);
  });
  it("tells them who it was, if there's snow on the ground", () => {
    let snowy = 0;
    for (let seed = 1; seed < 40 && snowy < 3; seed++) {
      const { w, g } = raid("pool", seed);
      const day = Array.from({ length: 366 }, (_, d) => d + 200).find((d) => lying(w, d) && lying(w, d + 1));
      if (!day) continue;
      w.t = day * 24 + 1;
      const was = likeOf(w, "pool"), { search } = comeOut(w);
      raided(w, g, search, [], 0);
      expect(likeOf(w, "pool")).toBeLessThan(was - 20);
      expect(w.camps.pool.reasons.some((x) => /footprints/.test(x.why))).toBe(true);
      expect(w.news.at(-1)!.says).toMatch(/snow/);
      snowy++;
    }
    expect(snowy).toBe(3);
  });
});
