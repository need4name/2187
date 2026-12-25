import { describe, expect, it } from "vitest";
import "./advance";
import { daysBeside, standsUp } from "./beside";
import { answer } from "./calls";
import { FIRST_EIGHT } from "./content";
import { athome, makePerson } from "./people";
import { newWorld } from "./start";
import { bond } from "./ties";
import type { World } from "./types";

/** Two of them together: one of the first eight, and somebody who came later. */
function couple(seed: number) {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 120 * 24 + 9;
  w.below.phase = 3;
  w.calls = [];
  const a = w.people[FIRST_EIGHT.find((id) => id !== w.leader && w.people[id].camp === "home" && id !== "kit")!];
  const b = makePerson(w, { age: 33, camp: "home" });
  b.camp = "home";
  Object.assign(bond(w, a, b), { v: 80, tie: "together", since: w.t - 900 });
  return { w, a, b };
}
const key = (w: World, k: string) => Object.keys(w.flags).filter((f) => f.startsWith(`${k}:`));
/** Days go by until something's said, letting everything settle itself. */
function until(w: World, days: number): string | null {
  for (let i = 0; i < days; i++) {
    w.t += 24;
    daysBeside(w);
    if (w.calls.length) return w.calls[0].what;
  }
  return null;
}

describe("somebody who isn't quite right", () => {
  it("starts with the spoons, once, about somebody who came later, and never the one who leads", () => {
    let seen = 0;
    for (let seed = 1; seed < 9; seed++) {
      const { w, a, b } = couple(seed);
      if (until(w, 200) !== "s_folded") continue;
      seen++;
      expect(w.calls[0].from).toBe(a.id);
      expect(w.calls[0].who.b).toBe(b.id);
      expect(key(w, "beside")).toEqual([`beside:${b.id}`]);
      answer(w, w.calls[0].id, 2);
    }
    expect(seen).toBeGreaterThan(6);
  });
  it("goes on to be one thing or the other, and only ever happens once", () => {
    const ways = new Set<string>();
    for (let seed = 1; seed < 26; seed++) {
      const { w } = couple(seed);
      if (until(w, 200) !== "s_folded") continue;
      answer(w, w.calls[0].id, 2);
      const next = until(w, 200);
      expect(["s_hand", "s_table"]).toContain(next);
      ways.add(next!);
      answer(w, w.calls[0].id, next === "s_table" ? 1 : 3);
      expect(until(w, 400)).toBe(null);
    }
    expect(ways.size).toBe(2);
  });
  it("on the night, opens the gate, or knocks on the inside of a bolted door", () => {
    for (const barred of [false, true]) {
      const { w, b } = couple(4);
      w.flags[`beside:${b.id}`] = -1;
      w.flags[`hollow:${b.id}`] = 1;
      if (barred) w.flags[`barred:${b.id}`] = 1;
      standsUp(w);
      expect(b.camp).toBe("");
      expect(!!w.flags.gate_open).toBe(!barred);
      expect(w.news.at(-1)!.says).toContain(b.name);
      expect(key(w, "hollow")).toEqual([]);
    }
  });
  it("leaves everybody else in bed", () => {
    const { w, b } = couple(4), n = athome(w).length;
    standsUp(w); // nothing's the matter with them
    w.flags[`beside:${b.id}`] = w.t;
    w.flags[`hollow:${b.id}`] = 0;
    standsUp(w); // and nothing ever was
    expect(athome(w).length).toBe(n);
  });
  it("doesn't trip over somebody who died or left in the middle of it", () => {
    const { w, b } = couple(4);
    w.flags[`beside:${b.id}`] = w.t;
    w.flags[`hollow:${b.id}`] = 1;
    b.camp = "";
    expect(until(w, 40)).toBe(null);
    expect(key(w, "beside")).toEqual([]);
    standsUp(w);
  });
});
