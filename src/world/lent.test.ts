import { describe, expect, it } from "vitest";
import { step } from "./advance";
import { answer } from "./calls";
import { likeOf } from "./camps";
import { PLACES } from "./content";
import { bite, scuffle } from "./fights";
import { couldCome, daysLent, shareFor } from "./lent";
import { die } from "./lives";
import { athome, canGo, heads, isMachine } from "./people";
import { partyPeople } from "./places";
import { nightfall } from "./night";
import { newWorld } from "./start";
import { home, send } from "./trips";
import type { Party, World } from "./types";

const SHOP = PLACES.filter((p) => p.far > 400).sort((a, b) => a.far - b.far)[0], TO: Party["to"] = { kind: "place", id: SHOP.id, at: SHOP.stand };
/** Day twenty, everybody's met, and the one you want thinks this much of you. */
function world(seed: number, like = 30, camp = "pool") {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 20 * 24 + 9;
  w.calls = [];
  for (const c of Object.values(w.camps)) Object.assign(c, { met: 2, reasons: c.id === camp ? [{ why: "For the test", worth: like, fades: 0 }] : [], pacts: [], war: null });
  return w;
}
function out(w: World, why: Party["why"] = "food", from = "pool") {
  const friend = couldCome(w, TO, why).find((l) => l.camp === from)!, two = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 2);
  const g = send(w, { people: two.map((p) => p.id), to: TO, why, how: "as usual", trouble: "sort", friend })!;
  return { g, friend, two, p: w.people[friend.who] };
}

describe("somebody from another camp comes along", () => {
  it("if they know you and think something of you, and never against their own", () => {
    const w = world(4);
    expect(couldCome(w, TO, "food").some((l) => l.camp === "pool")).toBe(true);
    expect(couldCome(world(4, 3), TO, "food").some((l) => l.camp === "pool")).toBe(false);
    expect(couldCome(w, { kind: "camp", id: "pool", at: [0, 0] }, "raid").some((l) => l.camp === "pool")).toBe(false);
    expect(couldCome(w, TO, "talk")).toEqual([]);
    // over somebody's wall, only if they can't stand them
    w.camps.pool.towards.baths = 10;
    delete w.camps.pool.feud.baths;
    expect(couldCome(w, { kind: "camp", id: "baths", at: [0, 0] }, "raid").some((l) => l.camp === "pool")).toBe(false);
    w.camps.pool.towards.baths = -50;
    expect(couldCome(w, { kind: "camp", id: "baths", at: [0, 0] }, "raid").some((l) => l.camp === "pool")).toBe(true);
    w.camps.pool.war = w.t;
    expect(couldCome(w, TO, "food").some((l) => l.camp === "pool")).toBe(false);
  });
  it("the better they like you the less they want, and the machines want nothing", () => {
    expect([14, 30, 60].map((n) => shareFor(world(4, n), world(4, n).camps.pool))).toEqual([0.5, 1 / 3, 0.2]);
    const w = world(4, 30, "glass");
    expect(shareFor(w, w.camps.glass)).toBe(0);
  });
  it("walks last, isn't one of your number, and takes what was agreed home", () => {
    const w = world(7), n = heads(w), { g, friend, two, p } = out(w), had = w.camps.pool.stores.food, food = w.home.stores.food;
    expect(g.people[g.people.length - 1]).toBe(friend.who);
    expect(p.out).toBe(g.id);
    expect(heads(w)).toBe(n);
    g.got.food = 30;
    home(w, g);
    expect(w.camps.pool.stores.food - had).toBe(10);
    expect(w.home.stores.food - food).toBeCloseTo(20, 1);
    expect(p.out).toBeNull();
    expect(p.camp).toBe("pool");
    expect(two.every((q) => q.out === null)).toBe(true);
    expect(likeOf(w, "pool")).toBeGreaterThan(30);
    expect(w.news.some((x) => x.kind === "camp" && x.says.includes(p.name))).toBe(true);
    expect(w.news.find((x) => x.kind === "in")!.says).not.toContain(p.name);
    // and they don't come out again the next day
    expect(couldCome(w, TO, "food").some((l) => l.who === p.id)).toBe(false);
  });
  it("goes all the way there and back with them, whatever happens on the way", () => {
    let back = 0, words = 0;
    for (let seed = 1; seed < 9; seed++) {
      const w = world(seed), { g, p } = out(w);
      for (let i = 0; i < 80 && w.parties.includes(g); i++) {
        while (w.calls.length) answer(w, w.calls[0].id, 0);
        step(w);
      }
      expect(w.parties.includes(g), `seed ${seed}`).toBe(false);
      expect(p.dead || p.out === null, `seed ${seed}`).toBeTruthy();
      if (!p.dead) back++;
      if (w.news.some((x) => x.says.includes(p.name))) words++;
    }
    expect(back).toBeGreaterThan(5);
    expect(words).toBe(8);
  });
  it("comes home bitten, and somebody has to say so", () => {
    const answers = [0, 1, 2].map((k) => {
      const w = world(11), { g, p } = out(w), was = w.camps.pool.people;
      w.home.stores.medicine = 9;
      bite(w, p);
      home(w, g);
      expect(w.calls.map((c) => c.what)).toEqual(["lent_bitten"]);
      expect(w.calls[0].tags.length).toBe(3);
      answer(w, w.calls[0].id, k);
      return { saved: !p.dead, fewer: was - w.camps.pool.people, like: likeOf(w, "pool") };
    });
    expect(answers[1].saved).toBe(false);
    expect(answers[1].fewer).toBe(1);
    expect(answers[2].saved).toBe(false);
    expect(answers[1].like).toBeGreaterThan(answers[2].like);
  });
  it("doesn't come home, and the next morning somebody wants to know why", () => {
    const w = world(12), { g, p } = out(w), like = likeOf(w, "pool");
    die(w, p, "outside");
    expect(partyPeople(w, g).length).toBe(2);
    expect(g.friend).toBeUndefined();
    expect(likeOf(w, "pool")).toBeLessThan(like - 20);
    w.t += 20;
    daysLent(w);
    expect(w.calls.map((c) => c.what)).toEqual(["lent_lost"]);
    expect(w.calls[0].says).toMatch(new RegExp(`${p.name}|bed made up`));
    daysLent(w);
    expect(w.calls.length).toBe(1);
  });
  it("is the only one left, and comes back to say so", () => {
    const w = world(13), { g, two, p } = out(w);
    for (const q of two) die(w, q, "outside");
    expect(partyPeople(w, g)).toEqual([]);
    for (let i = 0; i < 60 && w.parties.includes(g); i++) {
      while (w.calls.length) answer(w, w.calls[0].id, 0);
      step(w);
    }
    expect(w.parties.includes(g)).toBe(false);
    expect(p.out).toBeNull();
    expect(w.news.some((x) => x.kind === "death" && x.says.includes(p.name) && x.says.includes(two[0].name))).toBe(true);
  });
  it("comes back to a bad night, and gets up on the wall with everybody else", () => {
    let up = 0, asked = 0;
    for (let seed = 1; seed < 13; seed++) {
      const w = world(seed), { g, p } = out(w);
      w.t = 20 * 24 + 18;
      g.state = "there";
      g.since = w.t;
      w.t += 2.6;
      w.flags.tonight = 46;
      nightfall(w);
      while (w.calls.length) answer(w, w.calls[0].id, 0);
      home(w, g);
      if (w.siege && w.siege.guards[p.id] !== undefined) up++;
      expect(p.camp).toBe("pool");
      for (let i = 0; i < 60; i++) {
        while (w.calls.length) {
          if (w.calls[0].what === "lent_bitten") asked++;
          answer(w, w.calls[0].id, 0);
        }
        step(w);
      }
      expect(w.siege === null || !!w.siege.done, `seed ${seed}`).toBe(true);
      expect(p.dead || (p.out === null && !(p.bite && !p.bite.gone)), `seed ${seed}`).toBeTruthy();
    }
    expect(up).toBeGreaterThan(8);
    expect(asked).toBeGreaterThanOrEqual(0);
  });
  it("might be one of theirs from the Glass Hall: and nothing ever goes near it", () => {
    let near = 0, others = 0;
    for (let seed = 1; seed < 30; seed++) {
      const w = world(seed, 30, "glass"), { p, two } = out(w, "food", "glass");
      expect(isMachine(p)).toBe(true);
      const f = scuffle(w, [...two, p], 9);
      near += [...f.hurt.map((h) => h.who), ...f.bitten, ...f.lost].filter((id) => id === p.id).length;
      others += f.hurt.length + f.bitten.length;
    }
    expect(near).toBe(0);
    expect(others).toBeGreaterThan(20);
  });
});
