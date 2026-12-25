import { describe, expect, it } from "vitest";
import { newGame } from "../game/acts";
import { page } from "../tell/pages";
import { answer, put } from "./calls";
import { gone, likeOf } from "./camps";
import { comeBack, daysGrudges, evening } from "./grudges";
import { giveKey } from "./keys";
import { nightfall } from "./night";
import { newWorld } from "./start";
import type { World } from "./types";

function world(seed = 11): World {
  const w = newWorld({ seed, hard: 1, chipped: false });
  for (const c of Object.values(w.camps)) c.met = 2;
  w.t = 24 * 60 + 5;
  w.calls = [];
  w.home.settlers = 20;
  return w;
}
/** So many mornings, saying `pick` to whatever's asked. What came of it, in order. */
function mornings(w: World, days: number, pick = -1): string[] {
  const out: string[] = [];
  for (let d = 0; d < days; d++) {
    w.t += 24;
    daysGrudges(w);
    for (let k = 0; k < 4 && w.calls.length; k++) {
      out.push(w.calls[0].what);
      answer(w, w.calls[0].id, Math.min(pick, w.calls[0].tags.length - 1));
    }
    w.calls = [];
    w.table = null;
  }
  return out;
}

describe("somebody you've finished", () => {
  it("isn't always finished: something comes of it, not at once, and not for ever", () => {
    let some = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const w = world(seed), c = w.camps.pool;
      w.flags["among:pool"] = 9;
      gone(w, "pool", "us");
      w.calls = [];
      expect(mornings(w, 6)).toEqual([]);
      const l = mornings(w, 160).filter((x) => ["kettle", "gate_open", "stores_fire", "they_joined", "came_back"].includes(x));
      if (l.length) some++;
      expect(l.length).toBeLessThanOrEqual(5);
      expect(c.gone === null || c.people === 0).toBe(true);
    }
    expect(some).toBeGreaterThanOrEqual(14);
  });
  it("comes back with a new sign and most of the old faces", () => {
    const w = world(4), c = w.camps.baths, second = c.seconds[0];
    gone(w, "baths", "burned");
    expect(w.flags["grudge:baths"]).toBe(w.t);
    comeBack(w, c);
    expect(c.name).toBe("the New Baths");
    expect(c.gone).toBe(null);
    expect(c.people).toBeGreaterThanOrEqual(8);
    expect(c.leader).toBe(second);
    expect(w.people[c.leader].dead).toBeFalsy();
    expect(likeOf(w, "baths")).toBeLessThan(-20);
    expect(w.flags["grudge:baths"]).toBeUndefined();
    expect(JSON.stringify(page(newGame(w), "camp:baths"))).toContain("The New Baths");
    // and if it's done to them again, it isn't the New New Baths
    gone(w, "baths", "burned");
    comeBack(w, c);
    expect(c.name).toBe("the New Baths");
  });
  it("leaves a gate open, and that night they're in the yard without breaking anything", () => {
    const w = world(3);
    const c = put(w, "gate_open", { camp: "pool" })!;
    answer(w, c.id, 3);
    expect(w.flags.gate_open).toBe(1);
    w.t = 24 * 61 + 21.5;
    nightfall(w);
    expect(w.siege!.inside).toBeGreaterThanOrEqual(2);
    expect(w.siege!.says[0].says).toContain("The back gate was open");
    expect(w.flags.gate_open).toBe(0);
  });
  it("can be told somebody's sorry", () => {
    for (let seed = 1; seed < 12; seed++) {
      const w = world(seed);
      gone(w, "pool", "us");
      w.calls = [];
      const c = put(w, "stores_fire", { camp: "pool", who: { what: "a shelf" } })!;
      answer(w, c.id, 1); // a plate, left out
      if (w.flags["grudge:pool"] != null) continue;
      expect(mornings(w, 90).filter((x) => x !== "banded" && x !== "submits")).toEqual([]);
      return;
    }
    throw new Error("nobody ever ate it");
  });
});

describe("a white flag", () => {
  it("is sometimes only a piece of cloth, and somebody with sharp eyes can tell", () => {
    let tricks = 0, seen = 0, real = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const w = world(seed), c = w.camps.baths;
      c.war = w.t - 50;
      c.reasons = [{ why: "For the test", worth: -30, fades: 0.1 }];
      const q = put(w, "white_flag", { camp: "baths" })!, eye = q.tags.some((t) => t.icon === "eye");
      if (w.flags.trick) tricks++;
      if (eye) {
        seen++;
        expect(w.flags.trick).toBe(1); // nobody's ever accused of it wrongly
      }
      answer(w, q.id, 0);
      if (w.flags.trick) expect(c.war).not.toBe(null);
      else {
        expect(c.war).toBe(null);
        real++;
      }
    }
    expect(tricks).toBeGreaterThan(20);
    expect(real).toBeGreaterThan(10);
    expect(seen).toBeGreaterThan(5);
    expect(seen).toBeLessThan(tricks);
  });
});

describe("the ones who don't like you", () => {
  it("find each other, and can be talked out of it", () => {
    for (let seed = 1; seed < 40; seed++) {
      const w = world(seed);
      w.name.hard = 60;
      w.flags["grudge:chapel"] = w.t;
      for (const id of ["baths", "station"]) w.camps[id].reasons = [{ why: "For the test", worth: -40, fades: 0 }];
      w.camps.chapel.gone = { at: w.t, how: "us" };
      w.flags["goes:chapel"] = 9;
      let asked = null;
      for (let d = 0; d < 60 && !asked; d++) {
        w.t += 24;
        w.calls = [];
        daysGrudges(w);
        asked = w.calls.find((c) => c.what === "banded") ?? null;
      }
      if (!asked) continue;
      const [a, b] = [asked.camp!, asked.who.them];
      expect(w.flags[`band:${a}`]).toBe(w.t);
      expect(w.camps[a].towards[b]).toBeGreaterThanOrEqual(28);
      expect(asked.tags[0].do).toBe("envoy");
      for (let k = 0; k < 30 && w.flags[`band:${a}`] != null; k++) {
        const again = structuredClone(asked);
        w.calls = [again];
        answer(w, again.id, 1);
      }
      expect(w.flags[`band:${a}`]).toBeUndefined();
      return;
    }
    throw new Error("they never met");
  });
  it("send a cart, and it gets lighter, and one day it's riding low", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const w = world(seed), c = put(w, "submits", { camp: "pool" })!;
      answer(w, c.id, 1);
      expect(w.camps.pool.last.kneels).toBe(w.t);
      w.camps.pool.reasons = [{ why: "The night you came", worth: -45, fades: 0 }];
      for (const x of mornings(w, 90, 0)) seen.add(x);
    }
    expect(seen).toContain("kneel_short");
    expect(seen).toContain("kneel_cart");
  });
});

describe("the ones the dead finish", () => {
  it("come to your wall before dark some night, and somebody knows the coat", () => {
    let came = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const w = world(seed), c = w.camps.close, lead = w.people[c.leader];
      if (seed % 2) giveKey(w, c, { id: `k${seed}`, opens: "sky", from: "close" });
      gone(w, "close", "dead");
      for (let d = 0; d < 26; d++) {
        w.t += 24;
        w.calls = [];
        evening(w);
        const q = w.calls.find((x) => x.what === "fallen_leader");
        if (!q) continue;
        came++;
        expect(d).toBeGreaterThanOrEqual(1);
        expect(q.says).toContain(lead.name);
        const keys = w.home.keys.length;
        answer(w, q.id, 0);
        expect(lead.dead).toBeTruthy();
        if (seed % 2) expect(w.home.keys.length).toBe(keys + 1);
        w.t += 24;
        w.calls = [];
        evening(w);
        expect(w.calls).toEqual([]); // once is enough
        break;
      }
    }
    expect(came).toBeGreaterThan(14);
  });
});
