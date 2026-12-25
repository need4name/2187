import { describe, expect, it } from "vitest";
import { likeOf, theyAre } from "../world/camps";
import { newWorld } from "../world/start";
import { betweenPage } from "./camps";
import { newSetup, startPage } from "./start";
import { newGame } from "../game/acts";
import { page } from "./pages";

const met = (seed = 5) => {
  const w = newWorld({ seed, hard: 1, chipped: false });
  for (const c of Object.values(w.camps)) c.met = 2;
  return w;
};
const line = (w: ReturnType<typeof met>, id: string) => betweenPage(w)!.blocks.map((b) => (b.is === "portrait" && b.who === w.camps[id].leader ? String(b.words) : "")).join("");

describe("how they all get on", () => {
  it("says who likes whom, who's shooting at whom, and who's been having their tea together", () => {
    const w = met(), { baths, station, pool, chapel, close } = w.camps;
    for (const c of Object.values(w.camps)) for (const o of Object.keys(c.towards)) c.towards[o] = 0;
    expect(line(w, "baths")).toContain("keep themselves to themselves");
    pool.towards.chapel = chapel.towards.pool = 40;
    baths.feud.station = station.feud.baths = w.t;
    close.towards.baths = -60;
    close.towards.pool = 30;
    pool.towards.close = -20;
    w.flags["band:chapel"] = w.flags["band:close"] = w.t;
    expect(line(w, "pool")).toMatch(/get on with .*Chapel.*\. They don't care for .*Close/);
    expect(line(w, "station")).toMatch(/are shooting at .*Baths/);
    expect(line(w, "close")).toMatch(/having their tea with .*Chapel.*like .*Pool.* a good deal more than they're liked back.*can't stand .*Baths/);
    // only the ones you've spoken to, and nobody who's gone
    w.camps.glass.met = 1;
    chapel.gone = { at: w.t, how: "left" };
    expect(betweenPage(w)!.blocks.length).toBe(4);
    expect(line(w, "pool")).not.toContain("Chapel");
    expect(page(newGame(w), "between")!.title).toBe("How they all get on");
  });
  it("has to be about more than one of them", () => {
    const w = met();
    for (const c of Object.values(w.camps)) c.met = c.id === "pool" ? 2 : 0;
    expect(betweenPage(w)).toBe(null);
    expect(JSON.stringify(page(newGame(w), "camps"))).not.toContain("open:between");
  });
  it("reads as a sentence however they feel", () => {
    const w = met(), c = w.camps.pool;
    for (const worth of [-90, -30, 0, 20, 45, 90]) {
      c.reasons = [{ why: "For the test", worth: worth - likeOf(w, "pool") + (c.reasons[0]?.worth ?? 0), fades: 0 }];
      expect(theyAre(w, "pool")).toMatch(/^(They (don't trust|hate) us|They're (at war with us|wary|easy with us|friendly|as good as family))\.$/);
    }
  });
});

describe("the first page", () => {
  const kept = { auto: null, slots: [null, null, null], quiet: false } as never;
  it("says which town, and what stands out about it", () => {
    const s = newSetup();
    s.page = "new";
    expect(JSON.stringify(startPage(s, kept))).toContain("begin:page:where");
    s.page = "where";
    const rows = startPage(s, kept).blocks.flatMap((b) => (b.is === "goods" ? b.rows : []));
    expect(rows.length).toBe(5);
    expect(new Set(rows.map((r) => r.much))).toEqual(new Set(["helps", "hurts"]));
  });
});
