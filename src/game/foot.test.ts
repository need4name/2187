import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { atHome, type Home } from "../street/home";
import { nearestOn } from "../street/lines";
import { inSight, lineAhead, whoHears } from "../street/plan";
import { R, type Pace } from "../street/rules";
import { findRoute, nearest } from "../walk/nav";
import { cooking, sunOn } from "../world/calendar";
import { GROUNDS, PLACE, PLACES } from "../world/content";
import { apart } from "../world/land";
import { offOne } from "../world/metal";
import { athome, canGo } from "../world/people";
import { newWorld } from "../world/start";
import { send } from "../world/trips";
import { Crowd, offTheirGround } from "./crowd";
import { Foot, STEP_HOURS } from "./foot";
import { Town } from "./town";
import { Tracks } from "./tracks";

// the real map, with the real thousands of them on it: groups walked out of the gate and home again, and whether what
// the three tags promised is what happened
const town = new Town(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz"))), Object.values(GROUNDS));
function stage(seed: number, hour: number) {
  const w = newWorld({ seed, hard: 1, chipped: true, first: "saved" });
  w.calls = [];
  w.t = 24 * 6 + hour;
  town.raise(w.home);
  const crowd = new Crowd(town.theirs, seed, town.areaAt(w.home.gate[0], w.home.gate[1]), offTheirGround([w.home.ring, ...Object.values(GROUNDS).map((g) => g.ring)]));
  crowd.turn(hour < 5 || hour > 20);
  return { w, crowd, seed, home: { ring: w.home.ring, middle: w.home.middle, gate: w.home.gate, fire: w.home.fire } as Home };
}
type Stage = ReturnType<typeof stage>;
function sendTo({ w, crowd }: Stage, id: string, n = 3) {
  w.parties = [];
  crowd.taken.clear();
  for (const q of Object.values(w.people)) q.out = null;
  const g = send(w, { to: { kind: "place", id, at: PLACE[id].stand }, people: athome(w).filter((q) => canGo(w, q)).slice(0, n).map((q) => q.id), why: "look", how: "as usual", trouble: "call" })!, tracks = new Tracks();
  tracks.follow(w, town);
  return new Foot(w, g, town, crowd, tracks.all.get(g.id)!.line, 0);
}
/** What was said, and what came of it. */
interface Tally { asked: number; heard: number; unsaid: string[]; chases: number; lied: string[]; ends: Record<string, number> }
const nothing = (): Tally => ({ asked: 0, heard: 0, unsaid: [], chases: 0, lied: [], ends: {} });

/** Walk them until something comes of it, telling them what `choose` says whenever they ask, and keep count. */
function walk({ w, home }: Stage, f: Foot, choose: (f: Foot) => Pace, t: Tally, most = 9000): string {
  let ok = new Set<number>(), told: string | null = null, was = new Set<number>(), out = f.street.people.some((p) => !atHome(home, p.x, p.y));
  const end = (how: string) => {
    t.ends[how] = (t.ends[how] ?? 0) + 1;
    return how;
  };
  for (let k = 0; k < most; k++) {
    if (f.mode === "choosing") {
      const pace = choose(f), tag = f.tags!.find((q) => q.pace === pace)!, hunted = f.chased;
      f.choose(pace);
      t.asked++;
      t.chases += Number(hunted);
      ok = new Set(f.order!.ok.dead);
      told = hunted ? f.order!.told : null;
      if (!hunted) expect(tag.says === "nobody hears", tag.says).toBe(ok.size + f.order!.ok.nests.length === 0);
    }
    if (!f.going) return end(f.mode);
    const before = f.street, hunted = f.chased, came = f.tick(), { people, dead } = f.street;
    w.t += STEP_HOURS;
    for (let i = 0; i < people.length; i++) {
      const p = people[i], on = nearest(town.nav, p.x, p.y)!;
      expect(Math.hypot(on.x - p.x, on.y - p.y), "on their feet, on ground somebody could stand on").toBeLessThan(0.2);
      if (i) expect(Math.hypot(p.x - people[i - 1].x, p.y - people[i - 1].y), "never further behind than the string reaches").toBeLessThan(R.apart * 1.6);
    }
    if (!out && people.length && !atHome(home, people[0].x, people[0].y)) {
      out = true;
      expect(apart([people[0].x, people[0].y], home.gate), "out by the gate, and nowhere else").toBeLessThan(14);
    }
    for (const d of dead) if (!d.inside) expect(atHome(home, d.x, d.y), "none of the dead this side of the wall").toBe(false);
    const after = new Set(dead.filter((d) => d.mood === "after").map((d) => d.id));
    // the tags speak for the ones your people can see
    if (!hunted) for (const id of after) if (!was.has(id)) {
      t.heard++;
      const d = before.dead.find((q) => q.id === id);
      if (d && !ok.has(id) && inSight(before, d)) t.unsaid.push(`${f.order?.going.pace ?? "standing"}: ${d.mood} at ${Math.min(...before.people.map((p) => Math.hypot(p.x - d.x, p.y - d.y))).toFixed(1)}`);
    }
    was = after;
    if (came === "caught" && told && told !== "caught") t.lied.push(`said ${told}`);
    if (came) return end(came);
  }
  return end("for ever");
}

describe("the town's crowd, by the sun", () => {
  it("has more of them out in it as things go on, and the heat puts them down one by one till dark", () => {
    const { crowd } = stage(3, 12), all = [...crowd.byDay, ...crowd.byNight], out = () => all.filter(crowd.isOut), are = (kind: string) => out().filter((d) => d.kind === kind), down = () => all.filter((d) => d.mood === "down").length;
    crowd.sorts(0, 1, 0);
    const first = out().length;
    expect(["slow", "walks", "burns", "hunts"].map((k) => are(k).length)).toEqual([0, 0, 0, 0]);
    crowd.sorts(1, 14, 0);
    expect(out().length).toBeGreaterThan(first * 1.03);
    expect(are("slow").length).toBeGreaterThan(are("walks").length * 3);
    expect([are("burns").length > 40, are("hunts").length]).toEqual([true, 0]);
    crowd.sorts(2, 300, 3);
    expect(are("hunts").length).toBeGreaterThan(20);
    // through a hot day
    const by = [9, 11, 13, 15, 17].map((h) => {
      crowd.cook(cooking(28, h));
      return down();
    });
    expect(by[0]).toBe(0);
    for (let k = 1; k < by.length; k++) expect(by[k]).toBeGreaterThanOrEqual(by[k - 1]);
    expect(by[4]).toBeGreaterThan(are("slow").length * 0.5);
    const lay = all.find((d) => d.mood === "down")!, at = [lay.x, lay.y];
    crowd.stir([lay], 60, town.theirs);
    expect([lay.x, lay.y]).toEqual(at);
    // one that's run itself to a stop out on the street stays where it fell
    const burnt = are("burns")[0];
    crowd.settle(burnt, burnt.x + 3, burnt.y, { mood: "down", hot: 1 });
    crowd.cook(cooking(28, 16));
    expect(burnt.mood).toBe("down");
    crowd.turn(true);
    expect(down()).toBe(0);
    expect([burnt.mood, burnt.hot]).toEqual(["wandering", 0]);
    crowd.turn(false);
    crowd.cook(0);
    expect(down()).toBe(0);
  });
  it("one touch says what you're looking at, and nothing else changes", () => {
    const s = stage(4, 12), f = sendTo(s, PLACES[3].id);
    s.crowd.sorts(3, 60, 3);
    for (const d of f.street.dead.slice(0, 12)) for (const kind of [undefined, "quick", "big", "ear", "slow", "walks", "burns", "hunts"] as const) for (const mood of ["wandering", "asleep", "down", "after"] as const) {
      const was = f.order;
      f.pointAt({ ...d, kind, mood });
      expect(f.said!.says.length).toBeGreaterThan(12);
      expect(s.w.people[f.said!.who!]).toBeTruthy();
      expect(f.order).toBe(was);
    }
    const seen = f.street.dead.find((d) => inSight(f.street, d));
    if (seen) expect(f.at(seen.x, seen.y - 3, 6)).toBeTruthy();
    expect(f.at(f.lead.x, f.lead.y + 5000, 6)).toBeNull();
  });
  it("what's in one of them can come home, and you could have seen beforehand what it'd be", () => {
    const { w } = stage(5, 12), got = (kind?: string) => Array.from({ length: 200 }, () => offOne(w, kind)).filter((i) => i).map((i) => i!.kind);
    expect(got("walks").length).toBeGreaterThan(70);
    for (const [kind, is] of [["walks", "cooling"], ["hunts", "cooling"], ["slow", "thermo"], ["quick", "legs"], ["big", "arm"], ["ear", "ears"]]) expect(new Set(got(kind))).toEqual(new Set([is]));
    expect(got("burns")).toEqual([]);
    expect(got().length).toBeLessThan(25);
  });
});

describe("walking them there", () => {
  const near = PLACES.filter((p) => apart(p.stand, [2175, 9132]) < 1500), careful = (f: Foot): Pace => f.best ?? "run";
  it("keeps every promise the tags make, whatever's chosen, by day and by night", () => {
    const all = nothing();
    for (let seed = 1; seed <= 9; seed++) {
      const s = stage(seed, [9, 13, 17, 23][seed % 4]), pace = (["creep", "walk", "run"] as const)[seed % 3];
      const f = sendTo(s, near[(seed * 7) % near.length].id);
      f.goOn();
      walk(s, f, seed % 2 ? careful : () => pace, all);
    }
    // and with everything there is about, on a hot day late on
    for (let seed = 1; seed <= 6; seed++) {
      const s = stage(seed, [10, 13, 16][seed % 3]);
      s.w.t += 24 * 70;
      s.w.below.phase = 3;
      s.crowd.sorts(R.kinds.many(76, 3), 76, 3);
      s.crowd.cook(sunOn(s.w, s.w.t));
      const f = sendTo(s, near[(seed * 5) % near.length].id);
      f.goOn();
      walk(s, f, seed % 2 ? careful : () => "walk", all);
    }
    expect(all.unsaid).toEqual([]);
    expect(all.lied).toEqual([]);
    expect(all.asked).toBeGreaterThan(15);
    expect(all.heard).toBeGreaterThan(3);
    expect(all.ends["for ever"] ?? 0).toBe(0);
  });
  it("never leaves anybody stood there: something can always be done, and every wait ends in something being said", () => {
    const tricks = new Set<string>(), done: string[] = [];
    let blocked = 0, longest = 0, rounds = 0;
    for (let seed = 0; seed < 12; seed++) {
      const s = stage(seed, [9, 10, 13][seed % 3]), f = sendTo(s, seed % 2 ? near[(seed * 7) % near.length].id : "chemist");
      let sat = 0, throws = 0, k = 0;
      f.goOn();
      for (; k < 9000; k++) {
        if (f.mode === "choosing") {
          if (f.best) f.choose(f.best);
          else if (f.chased) f.choose("run");
          else if (f.trick && (f.trick.is !== "throw" || throws++ < 6)) {
            const t = f.trick;
            tricks.add(t.is);
            if (t.is === "round") {
              // the way they'd go is clear of everything they can see, and isn't the way they were going
              rounds++;
              expect(f.said!.and).toBeTruthy();
              const was = new Set(whoHears(f.street, lineAhead(f.street, f.order!.going), "creep").dead);
              expect(was.size).toBeGreaterThan(0);
              f.trying("round");
              expect([f.mode, f.order!.ok.dead.length]).toEqual(["walking", 0]);
            } else f.trying(t.is);
          } else {
            blocked++;
            f.wait();
          }
        }
        // whatever they're standing about for, it comes to something
        sat = f.mode === "waiting" ? sat + 1 : 0;
        longest = Math.max(longest, f.order?.put === undefined ? 0 : sat);
        if (sat > 700) f.choose("creep");
        if (!f.going) break;
        const came = f.tick();
        s.w.t += STEP_HOURS;
        if (came) break;
      }
      done.push(k < 9000 ? "done" : `${seed} never got anywhere`);
    }
    expect(done.filter((x) => x !== "done")).toEqual([]);
    expect(longest).toBeLessThanOrEqual(R.tricks.patience / R.tick + 2);
    expect([...tricks].length).toBeGreaterThan(2);
    expect(blocked).toBeLessThan(12);
  });
  it("stops waiting for one that's dropped, dozed off, gone, or isn't coming", () => {
    const s = stage(2, 13), f = sendTo(s, "chemist");
    f.goOn();
    for (let k = 0; k < 400; k++) f.tick();
    const { x, y } = f.lead, one = { ...f.street.dead[0], id: 77, x: x + 12, y, spot: [x + 12, y] as [number, number], goal: null, path: [], aim: null, inside: false, kind: undefined }, order = f.order ?? { to: [x + 60, y] as [number, number], along: null, going: { walk: findRoute(town.nav, x, y, x + 60, y)!, at: 0, pace: "creep" as const }, ok: { dead: [], nests: [] }, told: null, insist: false, low: 0 };
    const after = (now: object, line: string) => {
      f.street = { ...f.street, dead: [{ ...one, ...now }] };
      f.order = { ...order, going: { ...order.going, walk: { ...order.going.walk, total: 60 } as never }, put: 77, since: 0 };
      f.mode = "waiting";
      let k = 0;
      while (f.mode === "waiting" && k++ < 400) f.tick();
      expect(f.mode).toBe("choosing");
      expect(f.order!.put).toBeUndefined();
      expect(f.said!.line === line || line === "", `${f.said!.line}: ${f.said!.says}`).toBe(true);
      return k;
    };
    expect(after({ mood: "down", wait: 900 }, "dropped")).toBeLessThan(3);
    expect(after({ mood: "asleep" }, "dozed")).toBeLessThan(3);
    expect(after({ mood: "wandering", x: x + 40, wait: 900 }, "went")).toBeLessThan(3);
  });
  it("finds another road when there's somewhere it mustn't go", () => {
    const h = stage(1, 12).w.home, to = PLACE.chemist.stand, straight = findRoute(town.nav, h.gate[0], h.gate[1], to[0], to[1])!.pts, mid = Math.floor(straight.length / 4) * 2, spot = { x: straight[mid], y: straight[mid + 1], r: 14 };
    const round = findRoute(town.nav, h.gate[0], h.gate[1], to[0], to[1], [spot])!.pts;
    expect(nearestOn(straight, spot.x, spot.y).d).toBeLessThan(0.1);
    expect(nearestOn(round, spot.x, spot.y).d).toBeGreaterThan(9);
    expect(round.slice(-2).map(Math.round)).toEqual(straight.slice(-2).map(Math.round));
  });
  it("brings them home the way they went, in through the gate", () => {
    const all = nothing();
    for (const seed of [2, 5, 9]) {
      const s = stage(seed, 10), f = sendTo(s, near[(seed * 3) % near.length].id, 2);
      f.goOn();
      for (let k = 0; k < 500 && f.going; k++) f.tick();
      f.stop();
      f.goHome();
      const end = walk(s, f, careful, all);
      expect(["home", "caught"]).toContain(end);
      if (end === "home") for (const p of f.street.people) expect(atHome(s.home, p.x, p.y)).toBe(true);
    }
    expect(all.unsaid).toEqual([]);
    expect(all.ends.home).toBeGreaterThan(0);
  });
});
