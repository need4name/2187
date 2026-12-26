import { describe, expect, it } from "vitest";
import { couldCome } from "../world/lent";
import { athome, canGo } from "../world/people";
import { GROUNDS, PLACE } from "../world/content";
import { newWorld } from "../world/start";
import { send } from "../world/trips";
import type { World } from "../world/types";
import { playOut } from "./bot";
import { gridOf, sound, straight } from "./floor";
import { byTheDoor } from "./friend";
import { give, halt, offersAt, offersFor, waysOut } from "./offers";
import { overTheWall, raided } from "./raid";
import { about, anOther, busy, comeOut, goInside, here, mine, noise, outdoors, standing, turn } from "./rules";
import { ASKED, WORKING } from "../tell/inside";
import type { Inside, Mate, Role } from "./types";

/** Two of yours and one of somebody else's, just through the door of somewhere. */
function there(seed: number, from = "pool", at = "chemist", hour = 12, camp = false) {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 24 * 20 + hour;
  w.calls = [];
  for (const c of Object.values(w.camps)) Object.assign(c, { met: 2, war: null, pacts: [], reasons: [{ why: "For the test", worth: 40, fades: 0 }] });
  if (camp) for (const c of Object.values(w.camps)) c.towards[at] = -60;
  const to = camp ? { kind: "camp" as const, id: at, at: GROUNDS[at].middle } : { kind: "place" as const, id: at, at: PLACE[at].stand };
  const friend = couldCome(w, to, camp ? "raid" : "medicine").find((l) => l.camp === from)!, two = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 2);
  const g = send(w, { to, people: two.map((p) => p.id), why: camp ? "raid" : "medicine", how: "quietly", trouble: "call", friend })!;
  if (camp) overTheWall(w, g);
  else goInside(w, g);
  const i = w.inside!, m = i.mates[2];
  for (const d of i.doors) d.lock = 0;
  return { w, g, i, m, p: w.people[m.who], two };
}
/** What they're like, for a test: nothing much, but for this. */
const like = (w: World, m: Mate, nature: Partial<World["people"][string]["nature"]>) => Object.assign(w.people[m.who].nature, { brave: 0, kind: 0, generous: 0, honest: 0, patient: 0, loyal: 0 }, nature);
const ask = (w: World, m: Mate, role: Role) => give(w, offersFor(w, m.who).find((o) => o.role === role)!);
const empty = (i: Inside) => (i.others = []);

describe("somebody else's person, in there with you", () => {
  it("can be asked for three things, and does nothing you tell the others to", () => {
    const { w, i, m, two } = there(3);
    expect(m.friend).toBe("with");
    expect(mine(i).map((q) => q.who)).toEqual(two.map((p) => p.id));
    expect(offersFor(w, m.who).map((o) => o.role)).toEqual(["door", "noise"]);
    const inside = i.room.findIndex((r, t) => r > 1 && !gridOf(i).solid[t]);
    for (const o of offersAt(w, inside, null)) expect(o.orders.every((q) => q.m !== m)).toBe(true);
    expect(offersFor(w, two[0].id).map((o) => o.id)).toContain("watch");
    halt(w);
    expect(busy(i)).toBe(false);
  });
  it("watches the way in, just inside it, and stays there", () => {
    for (let seed = 1; seed < 12; seed++) {
      const { w, i, m } = there(seed);
      empty(i);
      like(w, m, {});
      ask(w, m, "door");
      for (let k = 0; k < 14; k++) turn(w);
      expect(m.job?.do, `seed ${seed}`).toBe("watch");
      expect(outdoors(i, m.at)).toBe(false);
      expect(i.doors.some((d) => outdoors(i, d.a) !== outdoors(i, d.b) && Math.min(straight(i.w, d.a, m.at), straight(i.w, d.b, m.at)) < 2.3), `seed ${seed}`).toBe(true);
      const at = m.at;
      for (let k = 0; k < 6; k++) turn(w);
      expect(m.at).toBe(at);
    }
  });
  it("makes a noise out front, and walks whatever comes off down the road", () => {
    let led = 0, back = 0;
    for (let seed = 1; seed < 15; seed++) {
      const { w, i, m } = there(seed), front = i.room.findIndex((r, t) => r === 0 && !gridOf(i).solid[t]);
      empty(i);
      like(w, m, {});
      for (const t of [front, front + 1, front + 2]) if (i.room[t] === 0 && !here(i).some((q) => q.at === t)) anOther(w, i, t, 2, "");
      const n = standing(i).length, town = w.dead.town;
      ask(w, m, "noise");
      for (const q of mine(i)) q.at = i.room.findIndex((r, t) => r > 1 && !gridOf(i).solid[t] && !here(i).some((x) => x.at === t));
      for (let k = 0; k < 30; k++) turn(w);
      led += i.led ?? 0;
      expect(i.led ?? 0).toBeLessThanOrEqual(n + 3);
      expect(w.dead.town).toBe(town);
      if (!m.away && m.friend === "with" && !i.lost.includes(m.who)) back++;
    }
    expect(led).toBeGreaterThan(15);
    expect(back).toBeGreaterThan(9);
  });
  it("runs for it if they're that sort, and not if they aren't", () => {
    const ran = (brave: number) => {
      let n = 0;
      for (let seed = 1; seed < 25; seed++) {
        const { w, i, m } = there(seed), near = i.room.findIndex((r, t) => r > 1 && !gridOf(i).solid[t]);
        empty(i);
        like(w, m, { brave: brave as never });
        m.at = near;
        for (let t = 0; t < i.room.length; t++) if (standing(i).length < 2 && t !== near && i.room[t] === i.room[near] && !gridOf(i).solid[t] && !here(i).some((q) => q.at === t)) {
          const o = anOther(w, i, t, 3, "");
          o.prey = m.who;
        }
        let went = false;
        for (let k = 0; k < 5; k++) {
          turn(w);
          went ||= m.off === "bolts";
        }
        if (went) n++;
      }
      return n;
    };
    expect(ran(2)).toBe(0);
    expect(ran(-2)).toBeGreaterThan(8); // the rest of the time they never got the chance
  });
  it("won't go till everybody has, if they're loyal", () => {
    let last = 0;
    for (let seed = 1; seed < 12; seed++) {
      const { w, i, m } = there(seed);
      empty(i);
      like(w, m, { loyal: 2 });
      // everybody well inside
      const deep = i.room.flatMap((r, t) => (r > 1 && !gridOf(i).solid[t] ? [t] : [])).sort((a, b) => straight(i.w, b, i.mates[0].at) - straight(i.w, a, i.mates[0].at));
      i.mates.forEach((q, k) => (q.at = deep[k * 2]));
      give(w, waysOut(w)[0]);
      let gone = 0, theirs = 0;
      for (let k = 1; k < 60 && !i.over; k++) {
        turn(w);
        if (!gone && mine(i).every((q) => outdoors(i, q.at))) gone = k;
        if (!theirs && (m.out || outdoors(i, m.at))) theirs = k;
      }
      expect(i.over, `seed ${seed}`).toBe(true);
      if (!theirs || theirs >= gone) last++;
    }
    expect(last).toBeGreaterThan(8);
  });
  it("might not be able to leave a key alone", () => {
    const slipped = (honest: number) => {
      let n = 0;
      for (let seed = 1; seed < 30; seed++) {
        const { w, g, i, m, p } = there(seed);
        empty(i);
        like(w, m, { honest: honest as never });
        m.bag.keys.push({ id: "k1", opens: "vault", from: "", name: "Somebody", place: "chemist" } as never);
        for (let k = 0; k < 25 && !m.off; k++) turn(w);
        if (!m.off) continue;
        n++;
        for (let k = 0; k < 40 && !i.over && !m.out; k++) turn(w);
        const { search } = comeOut(w);
        expect(search.keys).toEqual([]);
        expect(g.friend).toBeUndefined();
        expect(g.people).not.toContain(p.id);
        expect(w.news.some((x) => x.says.includes(p.name) || x.says.includes("short"))).toBe(true);
      }
      return n;
    };
    expect(slipped(2)).toBe(0);
    expect(slipped(-2)).toBeGreaterThan(15);
  });
  it("might not be anybody, quite: and then none of them so much as turn round", () => {
    for (let seed = 1; seed < 14; seed++) {
      const { w, i, m } = there(seed, "glass");
      expect(m.machine).toBe(true);
      const o = standing(i)[0];
      if (!o) continue;
      i.others = [o];
      // right beside it, for as long as you like
      for (const q of mine(i)) q.at = i.room.findIndex((r, t) => r === 0 && !gridOf(i).solid[t] && !here(i).some((x) => x.at === t));
      m.job = { do: "watch", on: m.at, turns: 1 };
      m.friend = "door";
      const by = [1, -1, i.w, -i.w].map((d) => o.at + d).find((t) => t >= 0 && t < i.room.length && !gridOf(i).solid[t] && i.room[t] === i.room[o.at]);
      if (by === undefined) continue;
      m.at = by;
      const was = o.is;
      for (let k = 0; k < 3; k++) turn(w);
      expect(o.is, `seed ${seed}`).toBeLessThanOrEqual(Math.max(was, 1));
      expect(i.bitten).toEqual([]);
    }
  });
  it("plays right through with everybody left to it, and it always adds up", () => {
    let over = 0;
    for (let seed = 1; seed < 40; seed++) for (const from of ["pool", "baths", "glass"]) {
      const { w, i, m, g } = there(seed, from);
      m.friend = (["with", "door", "noise"] as const)[seed % 3];
      playOut(w, undefined, () => {
        const at = [...about(i).map((q) => q.at), ...standing(i).map((o) => o.at)];
        expect(new Set(at).size, `${from} ${seed}`).toBe(at.length);
        for (const t of at) expect(gridOf(i).solid[t]).toBe(0);
      });
      if (i.over) over++;
      const { search } = comeOut(w);
      expect(Object.values(search.got).every((n) => n >= 0)).toBe(true);
      if (search.fight?.lost.length) expect(search.fight.lost.length).toBeLessThan(4);
      expect(g.people.length).toBe(g.friend ? 3 : 2);
    }
    expect(over).toBe(39 * 3);
  });
  it("is the face they saw, over somebody's wall, and gets the blame", () => {
    const { w, g, i, m, p } = there(5, "pool", "baths", 1, true), had = w.camps.baths.towards.pool;
    i.spotted.push(m.who);
    i.over = true;
    const spotted = i.spotted.slice(), { search } = comeOut(w);
    raided(w, g, search, spotted, 0);
    expect(w.camps.baths.towards.pool).toBeLessThan(had - 30);
    expect(w.news.some((x) => x.says.includes(`It's ${p.name} they saw`))).toBe(true);
    expect(w.camps.baths.war).toBeNull();
  });
});

describe("eyes that see warmth", () => {
  const with_ = (seed: number, grade: number | null) => {
    const w = newWorld({ seed, hard: 1, chipped: false });
    w.t = 24 * 20 + 12;
    w.calls = [];
    const two = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 2);
    if (grade !== null) two[0].implants.push({ kind: "eyes", make: "Helix", grade: grade as 0, from: "taken", odd: false, looked: true });
    w.places.chemist.asleep = 12;
    const g = send(w, { to: { kind: "place", id: "chemist", at: PLACE.chemist.stand }, people: two.map((p) => p.id), why: "medicine", how: "quietly", trouble: "call" })!;
    goInside(w, g);
    return { w, i: w.inside!, known: w.inside!.others.filter((o) => o.seen).length };
  };
  it("know who's behind a wall, further the better they are; cheap ones only see in the dark", () => {
    const seen = [null, 0, 1, 2, 3].map((grade) => Array.from({ length: 20 }, (_, k) => with_(k + 1, grade).known).reduce((a, b) => a + b, 0));
    expect(seen[1]).toBe(seen[0]);
    expect(seen[2]).toBeGreaterThanOrEqual(seen[1]);
    expect(seen[3]).toBeGreaterThan(seen[2]);
    expect(seen[4]).toBeGreaterThan(seen[3]);
  });
  it("only as warm shapes, for as long as they're near enough, and never a machine", () => {
    const { w, i } = with_(4, 3), felt = i.others.filter((o) => o.felt === i.turn);
    expect(felt.length).toBeGreaterThan(0);
    for (const o of felt) expect(straight(i.w, o.at, i.mates[0].at)).toBeLessThanOrEqual(8);
    turn(w);
    expect(i.others.filter((o) => o.felt === i.turn).length).toBeGreaterThan(0);
    for (const o of i.others) Object.assign(o, { iron: true, seen: false, felt: undefined });
    turn(w);
    expect(i.others.some((o) => o.felt !== undefined)).toBe(false);
  });
  it("and some of them are nearly out: colder, slower, and harder to wake", () => {
    let woke = 0, others = 0, n = 0;
    for (let seed = 1; seed < 60; seed++) {
      const { w, i } = with_(seed, null), g = gridOf(i), at = i.room.flatMap((r, t) => (r > 1 && !g.solid[t] ? [t] : []));
      empty(i);
      const from = at[Math.min(at.length - 1, 9)], far = sound(g, from, 60), [a, b] = [at[3], at[4]].map((t) => anOther(w, i, t, 0, ""));
      if (a.fails) n++;
      a.fails = true;
      b.fails = false;
      // a noise that only just gets as far as both of them
      noise(i, from, Math.max(far[a.at], far[b.at]) + 0.3);
      if (a.is) woke++;
      if (b.is) others++;
    }
    expect(n).toBeGreaterThan(2);
    expect(n).toBeLessThan(20);
    expect(others).toBe(59);
    expect(woke).toBeLessThan(6);
  });
});

describe("the words under a face", () => {
  it("are short enough to stand there", () => {
    for (const s of [...Object.values(WORKING), ...Object.values(ASKED)]) expect(s.length, s).toBeLessThanOrEqual(11);
  });
});

describe("keeping watch", () => {
  it("stays put when the rest are told to move, and hits the first thing that comes", () => {
    let hits = 0, tried = 0;
    for (let seed = 1; seed < 30; seed++) {
      const { w, i, m, two } = there(seed);
      empty(i);
      i.mates.splice(i.mates.indexOf(m), 1);
      const q = i.mates[0], spot = byTheDoor(i, q.at);
      if (spot === null) continue;
      q.at = spot;
      give(w, offersFor(w, two[0].id).find((o) => o.id === "watch")!);
      expect(busy(i)).toBe(false);
      const far = i.room.findIndex((r, t) => r > 1 && !gridOf(i).solid[t] && t !== spot && t !== i.mates[1].at), o = offersAt(w, far, null)[0];
      if (o) {
        expect(o.orders.every((x) => x.m !== q)).toBe(true);
        give(w, o);
      }
      const by = [1, -1, i.w, -i.w].map((d) => spot + d).find((t) => t >= 0 && t < i.room.length && !gridOf(i).solid[t] && i.room[t] === i.room[spot] && !here(i).some((x) => x.at === t));
      if (by === undefined) continue;
      const it_ = anOther(w, i, by, 2, "");
      tried++;
      for (let k = 0; k < 3; k++) turn(w);
      if (it_.down || it_.hp < 2) hits++;
      expect(i.lost.includes(q.who) || q.at === spot).toBe(true);
    }
    expect(tried).toBeGreaterThan(10);
    expect(hits / tried).toBeGreaterThan(0.6);
  });
  it("and a sleeve round it helps, once", () => {
    const { w, i, two } = there(9), q = i.mates[0];
    empty(i);
    two[0].hurt = 45;
    const o = offersFor(w, two[0].id).find((x) => x.id === "bind")!;
    expect(o.says).toBe("Tie it up");
    give(w, o);
    for (let k = 0; k < 4; k++) turn(w);
    expect(two[0].hurt).toBeLessThan(40);
    expect(q.bound).toBe(true);
    expect(offersFor(w, two[0].id).some((x) => x.id === "bind")).toBe(false);
  });
});
