// Keys: who's got them, how they change hands, and what one starts up.
import { describe, expect, it } from "vitest";
import { act } from "../game/acts";
import type { Game } from "../game/types";
import { overTheWall, raided } from "../inside/raid";
import { because, strike, weighTable } from "./camps";
import { PLACE } from "./content";
import { capacity, makes, running } from "./home";
import { giveKey, keysOf, toStart } from "./keys";
import { athome, canGo } from "./people";
import { answer } from "./calls";
import { newWorld } from "./start";
import { daysStory, lasts } from "./story";
import { send, arrive } from "./trips";
import type { World } from "./types";

const start = (seed = 4): World => {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 24 * 20 + 10;
  w.calls = [];
  for (const id of Object.keys(w.places)) w.places[id].known = Math.max(1, w.places[id].known) as 1;
  return w;
};
const some = (w: World, n: number) => athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, n).map((p) => p.id);

describe("keys", () => {
  it("are something the Close have from the first, and can lose over their own wall", () => {
    const w = start();
    expect(keysOf(w.camps.close).map((k) => k.opens)).toEqual(["sky"]);
    const g = send(w, { to: { kind: "camp", id: "close", at: [0, 0] }, people: some(w, 3), why: "raid", how: "quietly", trouble: "call" })!, i = overTheWall(w, g), key = i.piles.find((p) => p.key);
    expect(key?.key?.opens).toBe("sky");
    const slowed = w.below.slowed;
    raided(w, g, { got: { food: 0, water: 0, medicine: 0, timber: 0, charge: 0, rounds: 0, parts: 0, filters: 0, plm: 0, papers: 0 }, keys: [key!.key!], implants: [], papers: [], hours: 1, woke: 0, fight: null, left: false, noise: 0 } as never, [], 0);
    expect(g.keys).toHaveLength(1);
    expect(keysOf(w.camps.close)).toHaveLength(0);
    expect(w.below.slowed).toBeGreaterThan(slowed);
  });
  it("can be bought, once they like you, and never for nothing", () => {
    const w = start(), c = w.camps.close, id = keysOf(c)[0].id;
    c.met = 2;
    w.home.stores.medicine = 90;
    w.table = { camp: "close", party: null, room: 60, give: {}, take: {}, keys: [] };
    const g = { w, ui: { pages: [] } } as unknown as Game;
    act(g, `table:after:${id}`);
    expect(g.w.table?.after ?? []).toEqual([]); // not to a stranger
    because(w, "close", "You were discreet", 40);
    act(g, `table:after:${id}`);
    expect(g.w.table?.after).toEqual([id]);
    const t = { ...w.table!, after: [id] };
    expect(weighTable(w, t).ratio).toBeLessThan(0.1);
    expect(strike(w, t)).toBe(false);
    t.give = { medicine: 80 };
    expect(weighTable(w, t).ratio).toBeGreaterThan(1);
    expect(strike(w, t)).toBe(true);
    expect(w.home.keys.map((k) => k.opens)).toEqual(["sky"]);
    expect(keysOf(c)).toEqual([]);
  });
  it("start a place up, and stay in the lock", () => {
    const w = start();
    w.home.keys = [{ id: "k1", opens: "power", from: "bank" }];
    expect(toStart(w)?.id).toBe("power_perry");
    const g = send(w, { to: { kind: "place", id: "power_perry", at: PLACE.power_perry.stand }, people: some(w, 2), why: "look", how: "as usual", trouble: "call" })!;
    arrive(w, g);
    expect(w.calls[0]?.what).toBe("slot_power");
    const later = structuredClone(w), had = makes(w).charge, like = (x: World) => Object.values(x.camps).map((c) => c.reasons.length).reduce((a, b) => a + b, 0), before = like(w);
    answer(w, w.calls[0].id, 1);
    expect(running(w, "power")).toBe(true);
    expect(makes(w).charge).toBeGreaterThan(had + 4);
    expect(w.home.keys).toEqual([]);
    expect(like(w)).toBeGreaterThan(before);
    // or it can wait: they carry on with what they went for, and aren't asked again on the doorstep
    answer(later, later.calls[0].id, 2);
    expect(running(later, "power")).toBe(false);
    expect(later.home.keys).toHaveLength(1);
    expect(later.calls).toEqual([]);
    expect(capacity(w).food).toBeGreaterThan(0);
  });
  it("are what somebody else is after", () => {
    const w = start();
    w.places.power_perry.on = w.t;
    w.below.phase = 1;
    w.below.began = Math.floor(w.t / 24) - Math.ceil(lasts(w)) - 1;
    daysStory(w);
    expect(w.below.phase).toBe(2);
    expect(keysOf(w.camps.close)).toEqual([]);
    expect(keysOf(w.camps.glass).map((k) => k.opens)).toContain("sky");
    for (let d = 0; d < 9; d++) {
      w.t += 24;
      daysStory(w);
    }
    expect(running(w, "power")).toBe(false);
    expect(keysOf(w.camps.glass)).toHaveLength(2);
    // and there's nothing for a key to start, after that
    w.home.keys = [{ id: "k2", opens: "power", from: "bank" }];
    expect(toStart(w)).toBe(null);
  });
  it("help whoever's given them, and whoever's behind them", () => {
    const w = start(), helped = w.below.helped;
    giveKey(w, w.camps.pool, { id: "a", opens: "water", from: "x" });
    expect(w.below.helped).toBe(helped);
    giveKey(w, w.camps.glass, { id: "b", opens: "water", from: "x" });
    expect(w.below.helped).toBeGreaterThan(helped);
  });
});
