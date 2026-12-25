// Somebody's morning in a box on a wall: who can see it, what can be got out of it, and what it costs them.
import { describe, expect, it } from "vitest";
import { answer, put } from "./calls";
import { PLACE, PLACES } from "./content";
import { MORNINGS, stillThere, TODAY, whereTheySaid } from "./mornings";
import { athome, canGo } from "./people";
import { noStores } from "./home";
import { holds } from "./script";
import { newWorld } from "./start";
import { FOUND, pairOf } from "./story";
import { send } from "./trips";
import type { Call, World } from "./types";
import "./advance";

const start = (seed: number, chipped = true) => {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 24 * 9 + 11;
  w.calls = [];
  for (const p of Object.values(w.people)) p.chip = false;
  const two = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 2);
  two[1].chip = chipped;
  const g = send(w, { to: { kind: "place", id: "grocer_broad", at: PLACE.grocer_broad.stand }, people: two.map((p) => p.id), why: "food", how: "quietly", trouble: "call" })!;
  return { w, g, a: two[1] };
};
const ask = (w: World, word: string): Call => {
  const c = w.calls[0], i = c.tags.findIndex((t) => t.word === word);
  expect(i, `${word} in ${c.tags.map((t) => t.word).join(", ")}`).toBeGreaterThanOrEqual(0);
  answer(w, c.id, i);
  return w.calls[0];
};

describe("somebody's morning", () => {
  it("is only ever there for somebody with a chip in", () => {
    const no = start(1, false), yes = start(1);
    expect(put(no.w, "box", { party: no.g.id })).toBeNull();
    expect(put(yes.w, "box", { party: yes.g.id })!.from).toBe(yes.a.id);
  });
  it("shows them where something was put, and it's still there", () => {
    for (let seed = 1; seed < 25; seed++) {
      const { w, g, a } = start(seed), had = structuredClone(w.places);
      put(w, "box", { party: g.id });
      let c = ask(w, "Let it");
      expect(c.what).toBe("morning_1");
      const id = c.who.morning, m = MORNINGS[id], at = c.who.at;
      expect(m.kinds).toContain(PLACE[at].kind);
      expect(c.where).toBe(`${a.name}, ${m.at[0]}`);
      c = ask(w, "Keep watching");
      expect(c.says).not.toMatch(/\{/);
      expect(w.places[at].told).toMatchObject({ what: id, by: a.id });
      expect((w.places[at].left[m.good] ?? 0) - (had[at].left[m.good] ?? 0)).toBe(m.much);
      expect(stillThere(w)!.place).toBe(at);
      ask(w, "Come out of it");
      expect(w.calls.length).toBe(0);
      expect(w.flags.mornings ?? 0).toBe(0);
      // and there it is, when somebody goes to look
      g.to = { kind: "place", id: at, at: PLACE[at].stand };
      const got = { got: { ...noStores(), [m.good]: 3 }, keys: [], implants: [], papers: [], hours: 1, woke: 0, fight: null, left: false, shut: false, noise: 0 };
      w.news = [];
      if (m.there) {
        expect(whereTheySaid(w, g, { ...got, got: noStores() })).toBe(false);
        expect(w.places[at].told, "it's not gone till somebody's got it").toBeTruthy();
        whereTheySaid(w, g, got);
        expect(w.news[0].says).toContain(a.name);
        expect(w.places[at].told).toBeUndefined();
      } else expect(whereTheySaid(w, g, got)).toBe(true);
    }
  });
  it("can be come back to, if they come out before there's anything to see", () => {
    const { w, g } = start(3);
    put(w, "box", { party: g.id });
    const id = ask(w, "Let it").who.morning;
    ask(w, "Come out of it");
    expect(w.flags[`morning:${id}`]).toBe(0);
    expect(w.calls.length).toBe(0);
  });
  it("wears them out to see it through, and three of them make something for the table", () => {
    const { w, g, a } = start(5);
    const was = a.strain, seen = new Set<string>();
    for (let k = 0; k < 3; k++) {
      put(w, "box", { party: g.id });
      seen.add(ask(w, "Let it").who.morning);
      ask(w, "Keep watching");
      const c = ask(w, "Keep watching");
      expect(c.where).toContain("10:41");
      expect(w.found.includes("mornings")).toBe(false);
      ask(w, "Come out of it");
      expect(w.passing!.says.length).toBeGreaterThan(10);
    }
    expect(seen.size).toBe(3);
    expect(a.strain).toBeGreaterThan(was + 12);
    expect(w.found).toContain("mornings");
    // much later on there's one that isn't like the others
    expect(holds(w, "mornings=3")).toBe(true);
    w.below.phase = 2;
    put(w, "box", { party: g.id });
    let c = ask(w, "Let it");
    expect(c.what).toBe("morning_today");
    c = ask(w, "Come out of it");
    expect(c.says).toBe(TODAY.says[1]);
    ask(w, "Turn round");
    expect(w.found).toContain("watching");
    expect(pairOf("mornings", "watching")).toBeTruthy();
    expect(holds(w, "mornings=3")).toBe(true);
  });
  it("runs out in the end, and nothing's said about it", () => {
    const { w, g } = start(8);
    for (let k = 0; k < 6; k++) {
      expect(put(w, "box", { party: g.id })).toBeTruthy();
      ask(w, "Let it");
      ask(w, "Keep watching");
      ask(w, "Come out of it");
    }
    expect(holds(w, "mornings")).toBe(false);
  });
  it("one of them's about somebody who might still be there, if they don't leave it too long", () => {
    for (const [days, what] of [[5, "peaches"], [60, "peaches_late"]] as const) {
      const { w, g, a } = start(11), id = PLACES.find((p) => p.kind === "school")!.id;
      w.places[id].told = { what: "peaches", by: a.id, at: w.t };
      w.t += days * 24;
      g.to = { kind: "place", id, at: PLACE[id].stand };
      expect(whereTheySaid(w, g, { got: noStores(), keys: [], implants: [], papers: [], hours: 1, woke: 0, fight: null, left: false, shut: false, noise: 0 })).toBe(true);
      const c = w.calls[0], n = athome(w).length;
      expect(c.what).toBe(what);
      expect(w.people[c.who.c].sex).toBe("M");
      if (what === "peaches") {
        answer(w, c.id, 0);
        expect(athome(w).length).toBe(n + 1);
        expect(w.people[c.who.c].camp).toBe("home");
      }
      expect(w.places[id].told).toBeUndefined();
    }
  });
  it("is all written: every one somewhere real, and short enough for the note", () => {
    for (const m of Object.values(MORNINGS)) {
      expect(PLACES.some((p) => m.kinds.includes(p.kind) && p.far < 3200), m.id).toBe(true);
      expect([m.at.length, m.says.length]).toEqual([3, 3]);
      expect(m.at[2]).toBe("10:41. Nobody watching");
      for (const s of [...m.says, m.after, m.told]) expect(s.length, `${m.id}: ${s}`).toBeLessThan(262);
    }
    for (const f of ["mornings", "watching"]) expect(FOUND[f].says.length).toBeGreaterThan(20);
  });
});
