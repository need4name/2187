import { describe, expect, it } from "vitest";
import words from "../content/world/opening.json";
import { newGame } from "../game/acts";
import { indoorsAct } from "../game/indoors";
import { makeRng } from "../lineage/rng";
import { heads } from "../world/people";
import { newWorld } from "../world/start";
import { view } from "../tell/view";
import { playOpening, type Manner } from "./auto";
import { BOARDS, lay } from "./boards";
import { afterwards, openingWorld, partsFor } from "./rules";

const LEADERS = ["mara", "tomas", "wen", "nell", "idris", "jo", "bea"];
const start = (leader: string, chipped: boolean, seed = 5) => newGame(openingWorld({ seed, hard: 1, chipped, leader }));

describe("the day it happened", () => {
  it("lays its floors out with nothing stood on anything else, and every door somewhere", () => {
    for (const k of Object.keys(BOARDS) as (keyof typeof BOARDS)[]) {
      const l = lay(k), on = new Set<number>();
      expect(new Set(BOARDS[k].rows.map((r) => r.length)).size).toBe(1);
      for (const t of l.things) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) {
        expect(x < l.w && y < l.h, `${k}: ${t.what} runs off the edge`).toBe(true);
        expect(on.has(y * l.w + x), `${k}: something's under the ${t.what} at ${x},${y}`).toBe(false);
        on.add(y * l.w + x);
      }
      for (const d of l.doors) expect(l.room[d.a], `${k}: a door in the middle of a room`).not.toBe(l.room[d.b]);
    }
  });
  it("hands the parts round whoever isn't leading, and nobody gets two at once", () => {
    for (const id of LEADERS) {
      const p = partsFor(id), shop = [p.leader, p.one, p.two, "kit"];
      expect(new Set(shop).size, id).toBe(4);
      expect(Object.values(p).every(Boolean), id).toBe(true);
      expect([p.one, p.two, p.three, p.asker]).not.toContain(id);
      expect([p.one, p.two]).not.toContain(p.three);
    }
  });
  it("can be got through by anybody, whichever way they go about it, and nobody dies of it", () => {
    for (const [n, leader] of LEADERS.entries()) for (const manner of ["kind", "careful", "careless"] as Manner[]) {
      const g = start(leader, n % 2 === 0, 11 + n), lost: string[] = [];
      const presses = playOpening(g, manner, undefined, null, (q) => lost.push(...(q.w.inside?.lost ?? [])));
      expect(presses, `${leader}, ${manner}: stuck in the ${g.w.opening!.scene}`).toBeGreaterThan(20);
      expect(presses, `${leader}, ${manner}`).toBeLessThan(420);
      expect(lost).toEqual([]);
      const o = g.w.opening!, w = newWorld(afterwards(o)), lead = w.people[w.leader];
      expect(o.over).toBe(true);
      expect(w.opening ?? null).toBe(null);
      expect(w.leader).toBe(leader);
      if (manner === "kind") {
        expect(o.sol).toBe("with");
        expect(lead.marks).toContain("saved");
        expect(heads(w)).toBe(9);
      } else {
        expect(heads(w)).toBe(8);
        expect(lead.marks).not.toContain("saved");
      }
      if (manner === "careless") expect(o.broke).toBeGreaterThan(0);
      else expect(o.meds).toBe(true);
    }
  });
  it("lets the ones who went for the bags start with more to eat", () => {
    const g = start("mara", true, 3);
    playOpening(g, "careful");
    const o = g.w.opening!, a = newWorld(afterwards(o)), b = newWorld(o.begin);
    expect(o.bags.food ?? 0).toBeGreaterThan(5);
    expect(a.home.stores.food).toBeGreaterThan(b.home.stores.food);
    expect(a.people.mara.marks).toContain("practical");
    expect(a.people.nell.sick).toBeLessThan(b.people.nell.sick);
  });
  it("can be put down at any point and picked up again just as it was", () => {
    for (const [scene, turn] of [["home", 3], ["shop", 6], ["shop", 19], ["street", 9], ["church", 15], ["after", 0]] as const) {
      const g = start("bea", true, 21);
      playOpening(g, "kind", (q) => q.w.opening!.scene === scene && (q.w.inside?.turn ?? 0) >= turn);
      const again = newGame(JSON.parse(JSON.stringify(g.w)));
      expect(view(again).line).toBe(view(newGame(g.w)).line);
      expect(playOpening(again, "kind"), `${scene}, turn ${turn}`).toBeGreaterThanOrEqual(0);
      expect(again.w.opening!.over).toBe(true);
    }
  });
  it("can be left out", () => {
    const g = start("wen", false);
    indoorsAct(g, "in:skip");
    expect(view(g).tags.map((t) => t.act)).toEqual(["in:later", "in:skip"]);
    indoorsAct(g, "in:skip");
    expect(view(g).tags).toEqual([]);
    indoorsAct(g, "in:later");
    expect(g.w.opening!.over).toBe(true);
    expect(afterwards(g.w.opening!).first).toBe(undefined);
  });
  it("takes any press at all without falling over", () => {
    for (let s = 1; s <= 4; s++) {
      const r = makeRng(s * 31), g = start(LEADERS[s], s % 2 === 0, s);
      let k = 0;
      playOpening(g, "monkey", () => k > 700, r, (q) => {
        k++;
        const v = view(q);
        expect(v.line.length, `nothing to say in the ${q.w.opening!.scene}`).toBeGreaterThan(0);
        for (const t of v.tags) expect(t.word, t.act).toBeTruthy();
      });
    }
  });
  it("has a line for the bottom of the screen that a phone can hold", () => {
    for (const [k, l] of Object.entries(words.bars)) expect(l.replace(/\*/g, "").split(/(?<=[.?]) /)[0].length, k).toBeLessThan(48);
  });
});
