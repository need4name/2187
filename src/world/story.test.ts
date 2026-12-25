// The slow story underneath (bible 12): that it moves on by itself, that what you do hurries it or holds it up, and that
// every way of finishing it can be reached, and played on from. Nothing here says what any of it is.
import { describe, expect, it } from "vitest";
import { play } from "../game/player";
import { makeRng } from "../lineage/rng";
import { step, stopped } from "./advance";
import { answer } from "./calls";
import { newWorld } from "./start";
import { discover, ending, LAST, lasts, pairOf, tieUp } from "./story";
import type { Call, World } from "./types";

const copy = (w: World): World => structuredClone(w);
/** Days go by with nobody asking anything, till one of `calls` comes up. */
function on(w: World, days: number, ...calls: string[]): Call | null {
  const till = w.t + days * 24;
  for (let k = 0; k < days * 60 && w.t < till && !w.over; k++) {
    const c = w.calls.find((x) => calls.includes(x.what));
    if (c) {
      w.calls = [c];
      return c;
    }
    w.calls = [];
    w.table = null;
    if (w.siege?.done) w.siege = null;
    if (stopped(w)) break;
    step(w, Math.min(0.5, till - w.t));
  }
  return null;
}
const fed = (w: World) => {
  for (const g of ["food", "water", "medicine", "timber", "rounds"] as const) w.home.stores[g] = 400;
  w.home.settlers = 20;
  for (const p of Object.values(w.home.wall)) Object.assign(p, { tier: 3, health: 100 });
  return w;
};
const start = (() => {
  const w = newWorld({ seed: 8, hard: 1, chipped: true }), r = makeRng(4);
  play(w, 60, "careful", () => r.next());
  for (const c of Object.values(w.camps)) if (!c.gone) c.met = 2;
  w.calls = [];
  w.siege = null;
  return fed(w);
})();
/** The morning the last stage begins. */
const last = (() => {
  const w = copy(start);
  w.below.phase = LAST - 1;
  w.below.began = Math.floor(w.t / 24) - 400;
  w.flags.theirwall = 1;
  w.home.wall.east = { ...w.home.wall.east, tier: 3, health: 100 };
  for (const c of Object.values(w.camps)) c.held = c.temper === "guards" ? 90 : 10;
  expect(on(w, 3, "turn")).not.toBeNull();
  return w;
})();

describe("what's going on underneath", () => {
  it("goes through its stages in order, whatever you do", () => {
    const w = copy(newWorld({ seed: 3, hard: 1, chipped: false })), seen = [w.below.phase];
    for (let d = 0; d < 620 && w.below.phase < LAST; d++) {
      fed(w);
      if (d < 3) w.home.spirits = 70;
      on(w, 1);
      if (w.below.phase !== seen[seen.length - 1]) seen.push(w.below.phase);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it("is held up by people who work things out, and hurried along by people who hand things over", () => {
    const w = copy(start), [a, b] = ["cables", "quietstreet"];
    // whatever they'd worked out by then, they haven't
    w.tied = [];
    w.below.slowed = 0;
    const plain = lasts(w);
    discover(w, a, null);
    discover(w, b, null);
    expect(tieUp(w, a, b, null)).toBe(pairOf(a, b)!.says);
    expect(lasts(w)).toBeGreaterThan(plain);
    const helped = copy(w), before = lasts(w);
    helped.below.helped = 20;
    expect(lasts(helped)).toBeLessThan(before);
  });
  it("comes to a head: friends stop answering, and what others built for you comes down", () => {
    const guards = Object.values(last.camps).find((c) => c.temper === "guards")!, glass = Object.values(last.camps).find((c) => c.temper === "machines")!;
    expect(last.below.phase).toBe(LAST);
    expect(guards.pacts).toEqual([]);
    expect(glass.war).not.toBeNull();
    expect(last.home.wall.east.tier).toBe(0);
    expect(last.flags.theirwall).toBe(0);
  });
});

describe("every way it can end", () => {
  const tie = (w: World, a: string, b: string) => {
    discover(w, a, null);
    discover(w, b, null);
    tieUp(w, a, b, null);
  };
  const ways: Record<string, (w: World) => void> = {
    dark: (w) => tie(w, "cables", "quietstreet"),
    sky: (w) => {
      tie(w, "keys", "mirrors");
      w.home.keys.push({ id: "test", opens: "sky", from: "bank" });
    },
    other: (w) => {
      tie(w, "waver", "pad");
      w.below.friend = 5;
    },
    table: (w) => {
      w.coalition = { since: w.t } as unknown as World["coalition"];
      for (const c of Object.values(w.camps)) if (c.temper !== "machines") {
        c.gone = null as unknown as typeof c.gone;
        c.held = 5;
        c.pacts = [{ kind: "peace", since: w.t }, { kind: "together", since: w.t }] as typeof c.pacts;
      }
    },
    join: (w) => {
      w.home.spirits = 20;
    },
  };
  for (const [how, ready] of Object.entries(ways)) it(how, () => {
    const w = copy(last);
    w.calls = [];
    ready(w);
    const c = on(w, 14, `end_${how}`);
    expect(c, "it was never offered").not.toBeNull();
    const i = c!.tags.findIndex((t) => new RegExp(`ending ${how}\\b|goes \\w+ ${how}\\b`).test(t.do));
    expect(i).toBeGreaterThanOrEqual(0);
    answer(w, c!.id, i);
    expect(w.flags[`ending:${how}`]).toBe(1);
    const after = w.calls.find((x) => x.what === `after_${how}`);
    expect(after).toBeTruthy();
    answer(w, after!.id, 0);
    if (how === "join") expect(w.over).toBeTruthy();
    else {
      expect(w.over).toBeFalsy();
      fed(w);
      on(w, 30); // and it can be played on from
      expect(w.over).toBeFalsy();
      expect(w.flags.ended).toBe(1);
    }
  });
  it("or it doesn't, and you're still there", () => {
    const w = copy(last);
    w.home.spirits = 90;
    for (let d = 0; d < 24 && !w.flags.ended; d++) {
      fed(w);
      on(w, 1);
    }
    expect(w.flags["ending:held"]).toBe(1);
  });
  it("only ends once", () => {
    const w = copy(last);
    ending(w, "dark");
    ending(w, "sky");
    expect(w.flags["ending:sky"]).toBeUndefined();
  });
});
