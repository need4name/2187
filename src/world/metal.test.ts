import { describe, expect, it } from "vitest";
import { act, newGame } from "../game/acts";
import { page } from "../tell/pages";
import { weatherOf } from "./calendar";
import { answer } from "./calls";
import { heatRisk, lastOne, lessons, lookAt, looker, NEEDLE, pickings, remember } from "./metal";
import { athome, makeImplant } from "./people";
import { makeRng } from "../lineage/rng";
import { newWorld } from "./start";
import { send } from "./trips";
import { step } from "./advance";
import type { Implant, World } from "./types";

const world = (seed = 7) => newWorld({ seed, hard: 1, chipped: false });
const fitted = (kind: string, more: Partial<Implant> = {}): Implant => ({ ...makeImplant(makeRng(3), kind, 1, "taken"), odd: false, ...more });
/** Midday on the hottest day there is before the autumn. */
function hottest(w: World) {
  let best = 0;
  for (let d = 0; d < 130; d++) if (weatherOf(w, d).heat > weatherOf(w, best).heat) best = d;
  w.t = best * 24 + 12;
  return weatherOf(w, best).heat;
}

describe("the ones by the wall", () => {
  it("are nobody's business till somebody brings it up, and then it's settled once", () => {
    const w = world();
    w.t = 24 * 2 + 5;
    w.home.tally.killed = 40;
    expect(pickings(w, 12)).toBe("");
    expect(w.calls).toEqual([]); // not in the first few days
    w.t = 24 * 7 + 5;
    pickings(w, 12);
    const c = w.calls.find((x) => x.what === "needle")!;
    expect(c.tags.map((t) => t.word)).toEqual(["Everything we can use", "Only what's bolted on", "Bury them", "Leave them be"]);
    answer(w, c.id, 0);
    expect(w.flags.needle).toBe(NEEDLE.all);
    pickings(w, 12);
    expect(w.calls).toEqual([]);
  });
  it("are worth a little charge and a few parts, a whole one at a time, and nothing if they're left", () => {
    for (const [how, more] of [[NEEDLE.all, true], [NEEDLE.metal, false], [NEEDLE.bury, false], [NEEDLE.leave, false]] as const) {
      const w = world(), had = { ...w.home.stores }, tins = w.home.implants.length;
      w.flags.needle = how;
      let killed = 0;
      for (let i = 0; i < 60; i++) killed += 10, pickings(w, 10);
      const charge = w.home.stores.charge - had.charge, parts = w.home.stores.parts - had.parts, metal = w.home.implants.length - tins;
      expect(charge > 0, `${how}`).toBe(more);
      if (more) expect(charge / killed).toBeGreaterThan(0.03), expect(charge / killed).toBeLessThan(0.08);
      expect(Number.isInteger(charge) && Number.isInteger(parts)).toBe(true);
      if (how <= 2) expect(parts).toBeGreaterThan(5), expect(metal).toBeGreaterThan(0), expect(metal).toBeLessThan(14);
      else expect([parts, metal]).toEqual([0, 0]);
    }
  });
  it("can be changed your mind about, from the stores", () => {
    const g = newGame(world());
    g.w.flags.needle = NEEDLE.leave;
    expect(JSON.stringify(page(g, "stores"))).toContain("open:needle");
    act(g, `needle:${NEEDLE.bury}`);
    expect(g.w.flags.needle).toBe(NEEDLE.bury);
    expect(JSON.stringify(page(g, "needle"))).toContain("get buried");
    act(g, "needle:9");
    expect(g.w.flags.needle).toBe(NEEDLE.bury);
  });
});

describe("having a proper look at it", () => {
  it("tells you what somebody that good could tell you, and no more", () => {
    const w = world(), p = looker(w)!, liar = fitted("thermo"), odd = fitted("link", { odd: true });
    Object.assign(p.stats, { hands: 3, wits: 4 });
    p.skills.machines = 0;
    expect(lookAt(w, odd, p)).toContain("I wouldn't know if it wasn't");
    expect(odd).toMatchObject({ looked: true, sure: false });
    Object.assign(p.stats, { hands: 9, wits: 8 });
    p.skills.machines = 6;
    expect(lookAt(w, odd, p)).toContain("isn't in any of the drawings");
    expect(odd.sure).toBe(true);
    expect(lookAt(w, liar, p)).toContain("doesn't cool anything");
    expect(lookAt(w, fitted("cooling"), p)).toContain("real thing");
  });
  it("is one touch on the page, and then it says so", () => {
    const g = newGame(world());
    g.w.home.implants = [fitted("thermo"), fitted("hand")];
    expect(JSON.stringify(page(g, "metal")).match(/lookat:/g)?.length).toBe(2);
    act(g, "lookat:0");
    expect(g.ui.saying?.words.length).toBeGreaterThan(20);
    expect(JSON.stringify(page(g, "metal")).match(/lookat:/g)?.length).toBe(1);
  });
  it("gets done by whoever's sitting up with the papers", () => {
    const w = world();
    w.home.implants = [fitted("hand"), fitted("eyes")];
    const p = looker(w)!;
    p.job = "study";
    p.set = true;
    for (let i = 0; i < 24 * 2 * 4 && !w.over; i++) {
      step(w);
      for (const c of w.calls.slice()) answer(w, c.id, 0);
    }
    expect(w.home.implants.every((i) => i.looked)).toBe(true);
    expect(w.news.some((n) => n.kind === "found" && n.says.includes("a fine hand"))).toBe(true);
  });
});

describe("the worst of the heat", () => {
  it("is worse for whoever can't feel it, and nothing to whoever's really cooled", () => {
    const w = world(), heat = hottest(w), p = athome(w)[0];
    expect(heat).toBeGreaterThan(30);
    p.implants = [];
    const plain = heatRisk(w, p, "as usual");
    expect(plain).toBeGreaterThan(0);
    expect(plain).toBeLessThan(0.08);
    p.implants = [fitted("thermo")];
    expect(heatRisk(w, p, "as usual")).toBeGreaterThan(plain * 3);
    p.implants = [fitted("cooling")];
    expect(heatRisk(w, p, "as usual")).toBe(0);
    p.implants = [];
    w.t += 9; // nine at night
    expect(heatRisk(w, p, "as usual")).toBe(0);
  });
  it("puts somebody on the ground sooner or later, and the model's remembered: here, and in the next game", () => {
    let down = 0;
    for (let seed = 1; seed < 40 && !down; seed++) {
      const w = world(seed);
      hottest(w);
      const [a, b] = athome(w).filter((p) => p.sick < 10 && p.hurt < 10 && p.id !== w.leader);
      b.implants = [fitted("thermo")];
      send(w, { people: [a.id, b.id], to: { kind: "spot", id: "", at: [w.home.gate[0] + 1500, w.home.gate[1]] }, why: "look", how: "as usual", trouble: "call" });
      for (let i = 0; i < 8; i++) {
        const c = w.calls.find((x) => x.what === "down_fine");
        if (c) {
          down++;
          expect(c.says).toContain(b.name);
          expect(lastOne(w, b.implants[0])).toBe("We had one of these before, and somebody fell down in the heat.");
          const next = world(99);
          remember(next, lessons(w));
          expect(lastOne(next, fitted("thermo"))).toBe("You've seen one of these before. Somebody fell down in the heat.");
          expect(lastOne(next, fitted("hand"))).toBe("");
          answer(w, c.id, 0);
          expect(b.sick).toBeGreaterThan(15);
          break;
        }
        for (const x of w.calls.slice()) answer(w, x.id, 0);
        step(w);
      }
    }
    expect(down).toBe(1);
  });
});
