import { describe, expect, it } from "vitest";
import { step } from "./advance";
import { bell, toCome } from "./bell";
import { answer } from "./calls";
import { PLACES } from "./content";
import { nightfall } from "./night";
import { athome, canGo } from "./people";
import { newWorld } from "./start";
import { send, turnBack } from "./trips";
import type { Party, World } from "./types";

/** Dusk on a bad night, with two of them out at somewhere so far off. */
function night(seed: number, far = 700, radio = false, trouble: Party["trouble"] = "call") {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 20 * 24 + 18;
  w.calls = [];
  w.radio = radio;
  const at = PLACES.filter((p) => p.far >= far).sort((a, b) => a.far - b.far)[0], two = athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 2);
  const g = send(w, { people: two.map((p) => p.id), to: { kind: "place", id: at.id, at: at.stand }, why: "anything", how: "as usual", trouble })!;
  g.state = "there";
  g.since = w.t;
  w.t += 2.6;
  w.flags.tonight = 46;
  nightfall(w);
  bell(w);
  return { w, g, two };
}
const say = (w: World, icon: string) => {
  const c = w.calls.find((x) => x.what.startsWith("bell"))!;
  answer(w, c.id, c.tags.findIndex((t) => t.icon === icon));
};
const wall = (w: World) => answer(w, w.calls.find((c) => c.what === "bad_night")!.id, 1);
const go = (w: World, hours: number, on: () => void = () => {}) => {
  for (let i = 0; i < hours * 2; i++) {
    // whatever happens to them on the way, they see to it themselves
    while (w.calls.length) answer(w, w.calls[0].id, w.calls[0].tags.length - 1);
    step(w);
    on();
  }
};

describe("a bad night with people still out", () => {
  it("they hear the bell if they're near enough, and the radio if there is one", () => {
    expect(night(3).w.calls.map((c) => c.what)).toEqual(["bad_night", "bell"]);
    expect(night(3, 2400).w.calls.map((c) => c.what)).toEqual(["bad_night"]);
    expect(night(3, 2400, true).w.calls.map((c) => c.what)).toEqual(["bad_night", "bell_radio"]);
    // told to sort things out themselves, they don't ask; told to come home if there's trouble, they're already coming
    expect(night(3, 700, false, "sort").w.calls.length).toBe(1);
    const h = night(3, 700, false, "home");
    expect(h.w.calls.length).toBe(1);
    expect(h.g.state).toBe("back");
  });
  it("one of the answers is gold, and it says when they'd be there", () => {
    const { w } = night(5), c = w.calls[1];
    expect(c.tags.filter((t) => t.best).length).toBe(1);
    expect(c.tags[0].says).toMatch(/^There by about (quarter|half|\w+)/);
  });
  it("running, they're there long before they would have been, and up on the wall", () => {
    let up = 0, tried = 0;
    for (let seed = 1; seed < 13; seed++) {
      const { w, g, two } = night(seed);
      wall(w);
      const far = toCome(w, g);
      say(w, "run");
      expect(g.rush).toBe(true);
      expect(g.far).toBeLessThan(far / 640);
      let on = false;
      go(w, 4, () => (on ||= !!w.siege && two.some((p) => w.siege!.guards[p.id])));
      tried++;
      if (on) up++;
      expect(w.parties.includes(g) && !two.every((p) => p.dead)).toBe(false);
    }
    expect(up / tried).toBeGreaterThan(0.7);
  });
  it("behind a door that shuts, they stay where they are till it's light, and then come home", () => {
    for (let seed = 1; seed < 6; seed++) {
      const { w, g, two } = night(seed);
      wall(w);
      say(w, "door");
      go(w, 8);
      expect(w.parties).toContain(g);
      expect(two.every((p) => !p.dead && p.hurt < 60)).toBe(true);
      go(w, 24);
      expect(w.parties).not.toContain(g);
      expect(two.every((p) => !p.out)).toBe(true);
    }
  });
  it("called home while they're sitting it out, they come", () => {
    const { w, g } = night(4);
    wall(w);
    say(w, "door");
    turnBack(w, g);
    expect(g.holds).toBeUndefined();
    expect(g.state).toBe("back");
  });
  it("on a quiet night nobody's asked", () => {
    const w = newWorld({ seed: 2, hard: 1, chipped: false });
    w.t = 9 * 24 + 21;
    w.calls = [];
    nightfall(w);
    bell(w);
    expect(w.calls.length).toBe(0);
  });
});
