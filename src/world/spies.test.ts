import { describe, expect, it } from "vitest";
import { act, newGame } from "../game/acts";
import { floorOf } from "../game/indoors";
import { overTheWall, raided } from "../inside/raid";
import { gridOf, sides } from "../inside/floor";
import { comeOut, turn } from "../inside/rules";
import { Own, playOut } from "../inside/bot";
import { page } from "../tell/pages";
import { step } from "./advance";
import { answer } from "./calls";
import { knowRounds, sneakOdds } from "./camps";
import { heldBy, hold, leftThere } from "./held";
import { athome, canGo, ours } from "./people";
import { among, askFor, daysHeld, knownThere, passOdds, wouldPass } from "./spies";
import { newWorld } from "./start";
import { send } from "./trips";
import type { World } from "./types";

/** Somewhere that's met everybody, on a dry morning. */
function world(seed = 11): World {
  const w = newWorld({ seed, hard: 1, chipped: false });
  for (const c of Object.values(w.camps)) c.met = 2;
  w.t = 24 * 20 + 10;
  w.calls = [];
  return w;
}
const goer = (w: World, camp = "station") => wouldPass(w, camp, athome(w))!;
const over = (w: World, camp: string, n = 1, why: "listen" | "raid" = "listen") => {
  const first = goer(w, camp), rest = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader && p !== first);
  return send(w, { to: { kind: "camp", id: camp, at: [0, 0] }, people: [first, ...rest].slice(0, n).map((p) => p.id), why, how: "as usual", trouble: "call" })!;
};

describe("walking in with the rest of them", () => {
  it("is easier for one than for three, by day, and for somebody they've never seen", () => {
    const w = world(), p = goer(w), l = athome(w).filter((x) => canGo(w, x) && x !== p), one = passOdds(w, "station", [p], "ears", false);
    expect(one).toBeGreaterThan(0.6);
    expect(passOdds(w, "station", [p, l[0], l[1]], "ears", false)).toBeLessThan(one - 0.2);
    expect(passOdds(w, "station", [p], "ears", true)).toBeLessThan(one);
    expect(passOdds(w, "station", [p], "water", false)).toBeLessThan(one - 0.2);
    w.flags[`face:station:${p.id}`] = 1;
    expect(knownThere(w, "station", p)).toBe(true);
    expect(passOdds(w, "station", [p], "ears", false)).toBeLessThan(one - 0.25);
    expect(goer(w).id).not.toBe(p.id); // and then somebody else goes
  });
  it("is asked about once they're in, with everything there is to do in there", () => {
    const w = world(), g = newGame(w);
    act(g, "go:camp:station:listen");
    expect(g.ui.plan!.people).toEqual([goer(w).id]);
    expect(g.ui.plan!.people).not.toContain(w.leader);
    act(g, "plan:send");
    expect(w.parties.length).toBe(1);
    for (let k = 0; k < 40 && !w.calls.length; k++) step(w);
    const c = w.calls[0];
    expect(c.what).toBe("listen");
    expect(c.tags.map((t) => t.word)).toEqual(["Only listen", "See who walks where", expect.stringMatching(/^Leave something of .+'s?$/), "Let their water go", "Come away"]);
    for (const t of c.tags) expect(t.says).not.toMatch(/[{}]|undefined/);
  });
  it("finds out what's coming, if something is", () => {
    for (let seed = 1; seed < 12; seed++) {
      const w = world(seed), g = over(w, "station");
      w.flags["raid:station"] = w.t;
      among(w, g, "ears");
      if (g.state !== "back" || knownThere(w, "station", w.people[g.people[0]])) continue;
      expect(w.flags.expecting).toBe(1);
      expect(w.news.some((n) => n.kind === "warn")).toBe(true);
      return;
    }
    throw new Error("nobody ever got in");
  });
  it("learns their rounds, which is worth something going over the wall, and shows them on the floor from the start", () => {
    const w = world(3), g = over(w, "station", 3, "raid"), before = sneakOdds(w, g);
    w.flags["rounds:station"] = w.t;
    expect(knowRounds(w, "station")).toBe(true);
    expect(sneakOdds(w, g)).toBeGreaterThan(before + 0.1);
    const i = overTheWall(w, g), round = i.others.filter((o) => o.kind === "guard" && o.is === 1);
    expect(round.length).toBeGreaterThan(0);
    expect(round.every((o) => o.seen)).toBe(true);
    w.t += 24 * 21;
    expect(knowRounds(w, "station")).toBe(false); // they'll have changed it by then
  });
  it("can do them harm, or let somebody else be blamed for it", () => {
    let water = 0, blamed = 0;
    for (let seed = 1; seed < 30; seed++) {
      const w = world(seed), c = w.camps.close, had = c.stores.water, g = over(w, "close");
      c.idea = null;
      among(w, g, "water");
      if (c.stores.water < had * 0.5) water++;
      const v = world(seed), before = { ...v.camps.close.towards };
      among(v, over(v, "close"), "blame");
      if (Object.keys(before).some((k) => v.camps.close.towards[k] < before[k] - 20)) blamed++;
    }
    expect(water).toBeGreaterThan(4);
    expect(blamed).toBeGreaterThan(8);
    expect(water).toBeLessThan(28); // and it doesn't always work
  });
  it("never does anything but come home from somewhere nobody's a stranger", () => {
    const w = world(), g = over(w, "glass");
    for (let k = 0; k < 40 && !w.calls.length; k++) step(w);
    expect(w.calls[0].what).toBe("listen_glass");
    answer(w, w.calls[0].id, 1);
    expect(g.state).toBe("back");
    expect(heldBy(w)).toEqual([]);
  });
});

describe("somebody they've got hold of", () => {
  it("is asked about, and comes home when it's paid", () => {
    const w = world(), p = goer(w), food = 60;
    Object.assign(w.home.stores, { food, water: 60, medicine: 20, charge: 20, parts: 20, timber: 40 });
    hold(w, p, "station");
    expect(athome(w)).not.toContain(p);
    const c = askFor(w, p)!;
    expect(c.what).toBe("held");
    expect(c.tags[0].says).toMatch(/^[a-z0-9 -]+, and they'd like it brought round$/i);
    const before = Object.values(w.home.stores).reduce((a, b) => a + b, 0);
    answer(w, c.id, 0);
    expect(p.away).toBe(null);
    expect(athome(w)).toContain(p);
    expect(Object.values(w.home.stores).reduce((a, b) => a + b, 0)).toBeLessThan(before);
  });
  it("can be gone and got: the plan's there to be made, and it says who's in there", () => {
    const w = world(), p = goer(w), g = newGame(w);
    hold(w, p, "station");
    act(g, `held:${p.id}`);
    const c = w.calls[0];
    act(g, `answer:${c.id}:2`);
    expect(g.ui.plan).toMatchObject({ why: "raid", to: { kind: "camp", id: "station" } });
    const sheet = JSON.stringify(page(g, "camp:station"));
    expect(sheet).toContain(`What do they want for ${p.name}?`);
  });
  it("is sat in the store, and gets up and comes along when one of yours gets to them", () => {
    const w = world(5), p = goer(w);
    hold(w, p, "close");
    const g = over(w, "close", 2, "raid"), i = overTheWall(w, g), at = i.held!.at;
    expect(i.held!.who).toBe(p.id);
    expect(floorOf({ ...newGame(w), w })!.held).toBe(null); // not till somebody's seen them
    // put somebody next to them
    i.others = [];
    const m = i.mates[0];
    const grid = gridOf(i);
    m.at = m.was = sides(grid, at).find((t) => !grid.solid[t] && i.room[t] === i.room[at])!;
    m.way = [];
    turn(w);
    expect(i.held).toBe(null);
    expect(i.beats.some((b) => b.is === "freed" && b.who === p.id)).toBe(true);
    expect(i.mates.map((x) => x.who)).toContain(p.id);
    expect(p.away).toBe(null);
    playOut(w, new Own("careful"));
    const { search } = comeOut(w);
    expect(g.people).toContain(p.id);
    raided(w, g, search, [], 0);
    expect(g.state).toBe("back");
  });
  it("is fetched by the ones who go when they're left to it, more often than not", () => {
    let got = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const w = world(seed), p = goer(w);
      hold(w, p, "close");
      w.t += 14; // the middle of the night
      const g = over(w, "close", 3, "raid");
      overTheWall(w, g);
      playOut(w, new Own("careful"));
      comeOut(w);
      if (!p.away) got++;
    }
    expect(got).toBeGreaterThanOrEqual(7);
  });
  it("doesn't go on for ever", () => {
    for (let seed = 1; seed < 8; seed++) {
      const w = world(seed), p = goer(w);
      hold(w, p, seed % 2 ? "station" : "baths");
      for (let day = 0; day < 160 && p.away && !p.dead; day++) {
        w.t += 24;
        w.calls = [];
        daysHeld(w);
      }
      expect(!!p.dead || !p.away).toBe(true);
    }
  });
  it("is sometimes what's become of whoever didn't get back over the wall", () => {
    let held = 0, dead = 0;
    for (let seed = 1; seed < 40; seed++) {
      const w = world(seed), g = over(w, "station", 2, "raid"), id = g.people[1];
      leftThere(w, [id], "station");
      if (w.people[id].dead) dead++;
      else if (w.people[id].away?.why === "held") held++;
      expect(g.people).not.toContain(id);
      expect(ours(w).filter((p) => p.away?.why === "held" && p.out)).toEqual([]);
    }
    expect(held).toBeGreaterThan(8);
    expect(dead).toBeGreaterThan(8);
  });
});
