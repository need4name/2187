import { describe, expect, it } from "vitest";
import { play } from "../game/player";
import { situation } from "../../tools/world/situations";
import { makeRng } from "../lineage/rng";
import { pass, step } from "./advance";
import { DECKS, EVENTS, answer, canSpare, put } from "./calls";
import { athome, ours } from "./people";
import { DOES, holds, read, type Step } from "./script";
import { ICONS, SAME } from "../screen/icons";
import { daysLives, die, firstOfIt } from "./lives";
import { newWorld } from "./start";
import { home, send } from "./trips";
import type { World } from "./types";

const copy = (w: World): World => structuredClone(w);
/** Anything that isn't a proper number, or a word that never got filled in. */
function wrong(x: unknown, at = "world", out: string[] = []): string[] {
  if (typeof x === "number") {
    if (!Number.isFinite(x)) out.push(at);
  } else if (typeof x === "string") {
    if (/undefined|NaN|\[object|\{\w+\}/.test(x) && !/\.do$|\.then$/.test(at)) out.push(`${at}: ${x}`);
  } else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (k !== "due") wrong(v, `${at}.${k}`, out); // what's still to come has its names put in when it comes
  return out;
}
const steps = (l: Step[]): Step[] => l.flatMap((s) => [s, ...s.blocks.flatMap(steps)]);

/** Somewhere well on in the story, with every camp known, all sorts of people, and something in every cupboard. */
function later(seed: number, days: number): World {
  const w = newWorld({ seed, hard: 1, chipped: true });
  play(w, days, "careful", makeRng(seed).next);
  for (const c of Object.values(w.camps)) c.met = c.gone ? c.met : 2;
  w.calls = [];
  w.table = null;
  for (const g of ["food", "water", "medicine", "timber", "charge", "rounds", "parts", "filters", "plm", "papers"] as const) w.home.stores[g] = Math.max(w.home.stores[g], 45);
  if (!w.home.keys.length) w.home.keys.push({ id: "k1", opens: "power", from: "bank" });
  w.home.settlers = Math.max(w.home.settlers, 14);
  w.radio = true;
  return w;
}
const mid = later(11, 45), late = later(5, 150);

describe("what's written", () => {
  it("has a name of its own for every situation", () => {
    const all = Object.values(DECKS).flatMap((d) => Object.keys(d));
    expect(all.filter((id, k) => all.indexOf(id) !== k)).toEqual([]);
  });
  it("keeps a name in the middle of a sentence as part of the sentence", () => {
    expect(read("mood 3 '{b}'s back'; say 'That's {b} down. It isn't {b}'s coat.' a; chance 0.5 { food 2 } { say 'It's {b}.' b }").map((s) => [s.verb, ...s.args])).toEqual([["mood", "3", "{b}'s back"], ["say", "That's {b} down. It isn't {b}'s coat.", "a"], ["chance", "0.5"]]);
  });
  it("is made of words that mean something", () => {
    const bad: string[] = [], words: Record<string, number[]> = { mood: [2], like: [3], likes: [3], say: [1, 2], news: [1, 2, 3], strain: [2], hurt: [2], sick: [2], bond: [3], settlers: [1], food: [1], water: [1], flag: [2], chance: [1], learns: [3], nature: [3], fame: [2], towards: [2] };
    for (const [id, e] of Object.entries(EVENTS)) {
      for (const line of [e.now, e.then, ...(e.tags ?? []).map((t) => t.do)]) {
        if (!line) continue;
        for (const s of steps(read(line))) {
          if (!DOES[s.verb]) bad.push(`${id}: what's "${s.verb}", in "${line}"`);
          else if (words[s.verb] && !words[s.verb].includes(s.args.length)) bad.push(`${id}: ${s.verb} with ${s.args.length} words: ${line}`);
        }
      }
      for (const q of [e.when, ...(e.tags ?? []).flatMap((t) => [t.if, typeof t.best === "string" ? t.best : undefined])]) if (q) holds(mid, q.replace(/them/g, "pool").replace(/\{\w+\}/g, "0"));
      for (const t of e.tags ?? []) if (!ICONS[SAME[t.icon] ?? t.icon]) bad.push(`${id}: there's no picture called "${t.icon}"`);
      expect(e.says.length, id).toBeGreaterThan(0);
      if (id !== "talk" && !id.startsWith("morning_")) for (const s of e.says) expect(s.length, `${id} says nothing`).toBeGreaterThan(8);
    }
    expect(bad).toEqual([]);
  });
  it("never says a thing the same way twice until it's said it every other way", () => {
    const w = newWorld({ seed: 4, hard: 1, chipped: false }), who = { a: "kit", about: "ten or so", n: "10", sleeps: "they'd sleep through it" };
    for (const id of ["door", "followed", "caught", "woken", "bad_night", "crowd_seen"]) {
      const ways = EVENTS[id].says.length, heard = Array.from({ length: ways * 2 }, () => put(w, id, { who })!.says);
      expect(new Set(heard.slice(0, ways)).size, id).toBe(ways);
      expect(heard.slice(ways), id).toEqual(heard.slice(0, ways));
      // and having been asked isn't the same as having answered: nobody settles it for you on the strength of that
      expect(w.flags[`said:${id}`], id).toBeUndefined();
      w.calls = [];
    }
  });
  it("keeps the apostrophes in what people say", () => {
    expect(read("mood 7 'We're at the end of the table'; like them 3 'Bea's idea'; say 'It's the wolves' tree, isn't it' a")).toEqual([
      { verb: "mood", args: ["7", "We're at the end of the table"], blocks: [] },
      { verb: "like", args: ["them", "3", "Bea's idea"], blocks: [] },
      { verb: "say", args: ["It's the wolves' tree, isn't it", "a"], blocks: [] },
    ]);
  });
});

describe("what it costs", () => {
  it("can't be paid with what you haven't got", () => {
    const w = newWorld({ seed: 6, hard: 1, chipped: false }), words = () => put(w, "soap")!.tags.map((t) => t.do);
    w.home.stores.water = 40;
    expect(words().some((d) => d.startsWith("water -8"))).toBe(true);
    w.calls = [];
    w.home.stores.water = 2;
    expect(words().some((d) => d.startsWith("water -8"))).toBe(false);
    expect(w.calls.at(-1)!.tags.length).toBeGreaterThan(0);
    // being given something, or losing it to chance, isn't a price
    expect(canSpare(w, "food 6; mood 3 'x'")).toBe(true);
    expect(canSpare(w, "chance 0.5 { food -9 } { food 3 }")).toBe(true);
    expect(canSpare(w, "water -9")).toBe(false);
  });
});

describe("what's said about just the one", () => {
  it("never makes a crowd of it", () => {
    for (const [id, e] of Object.entries(EVENTS)) if (e.one) for (const s of e.one) {
      expect(s, id).not.toMatch(/\{n\}|\{about\}|\bThey(?:'re| were|'ve)\b|both sides/);
      expect(s.length, id).toBeGreaterThan(8);
    }
    for (const id of ["followed", "caught", "door", "woken"]) expect(EVENTS[id].one?.length, id).toBeGreaterThan(3);
  });
});

describe("every situation, and every answer to it", () => {
  const all = Object.entries(EVENTS), missed: Record<string, string[]> = {};
  for (const [name, w0] of [["mid", mid], ["late", late]] as const)
    it(`can be put to you and answered (${name})`, () => {
      const never: string[] = [], bad: string[] = [];
      for (const [id, e] of all) {
        const { w, c } = situation(w0, id);
        if (!c) {
          never.push(id);
          continue;
        }
        bad.push(...wrong({ says: c.says, where: c.where, tags: c.tags.map((t) => [t.word, t.says]) }, id));
        if (c.tags.length && c.tags.filter((t) => t.best).length > 1) bad.push(`${id}: more than one answer most people would give`);
        // the face on the card is whoever the card says is talking
        const face = c.from ? w.people[c.from] : null, talking = Object.values(w.people).find((p) => !p.dead && new RegExp(`^${p.name}(,|$)`).test(c.where));
        if (/^\{\w+\}/.test(e.where ?? "") && talking && talking.name !== face?.name) bad.push(`${id}: ${talking.name} is talking, and it's ${face?.name ?? "nobody"}'s face`);
        for (let i = -1; i < c.tags.length; i++) {
          if (c.tags[i]?.do === "board") continue;
          const x = copy(w);
          try {
            answer(x, c.id, i);
            x.calls = [];
            x.table = null;
            if (!x.over) pass(x, 6);
            bad.push(...wrong(x, `${id}, answer ${i} (${c.tags[i]?.do ?? c.then})`).slice(0, 3));
          } catch (err) {
            bad.push(`${id}, answer ${i} (${c.tags[i]?.do ?? c.then}): ${(err as Error).stack?.split("\n").slice(0, 3).join(" | ")}`);
          }
        }
      }
      missed[name] = never;
      expect(bad).toEqual([]);
    });
  it("each of them can happen in one or the other", () => {
    expect(missed.mid.filter((x) => missed.late.includes(x))).toEqual([]);
  });
});

describe("a long time", () => {
  it("is the same every time you play it the same way", () => {
    const go = () => {
      const w = newWorld({ seed: 77, hard: 1, chipped: false });
      play(w, 40, "careful", makeRng(3).next);
      return JSON.stringify(w);
    };
    expect(go()).toBe(go());
  });
  it("can be put away and taken out again half way through", () => {
    const a = newWorld({ seed: 8, hard: 1, chipped: true });
    play(a, 20, "careful", makeRng(3).next);
    const b = JSON.parse(JSON.stringify(a)) as World;
    play(a, 12, "careful", makeRng(9).next);
    play(b, 12, "careful", makeRng(9).next);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  for (const style of ["careful", "careless", "monkey"] as const)
    it(`never breaks, however it's played (${style})`, () => {
      for (const seed of [21, 22]) {
        const w = newWorld({ seed, hard: 2, chipped: seed % 2 === 0 });
        play(w, 90, style, makeRng(seed).next, (x) => {
          for (const g of Object.values(x.home.stores)) expect(g).toBeGreaterThanOrEqual(-1e-6);
          for (const p of ours(x)) if (p.out) expect(x.parties.some((q) => q.id === p.out), `${p.name} is out with nobody`).toBe(true);
          for (const q of x.parties) for (const id of q.people) if (!x.people[id]?.dead) expect(x.people[id].out).toBe(q.id);
        });
        expect(wrong(w)).toEqual([]);
      }
    });
});

describe("something you said a while ago", () => {
  const sent = () => {
    const { w } = situation(mid, "letter"), c = w.calls[0];
    w.passing = null;
    w.due = [];
    answer(w, c.id, 0);
    return { w, a: w.people[c.who.a] };
  };
  it("comes back on another day, from whoever it was", () => {
    const { w, a } = sent(), t = w.t;
    expect(w.passing!.who).toBe(a.id);
    expect(w.due).toHaveLength(1);
    let back = -1;
    for (let k = 0; k < 24 * 2 * 12 && back < 0; k++) {
      w.calls = [];
      w.table = null;
      step(w);
      if (w.news.some((n) => n.at > t && /Hull/.test(n.says))) back = w.t - t;
    }
    expect(back).toBeGreaterThan(24 * 7 - 1);
    expect(back).toBeLessThan(24 * 11);
    expect(w.news.find((n) => n.at > t && /Hull/.test(n.says))!.who).toBe(a.id);
    expect(w.due).toHaveLength(0);
  });
  it("isn't said by anybody who's gone since", () => {
    const { w, a } = sent(), t = w.t;
    die(w, a, "home");
    for (let k = 0; k < 24 * 2 * 9; k++) {
      w.calls = [];
      w.table = null;
      step(w);
    }
    expect(w.news.some((n) => n.at > t && /Hull/.test(n.says))).toBe(false);
    expect(w.due).toHaveLength(0);
  });
});

describe("being bitten", () => {
  it("is asked about when it's found, once more if the knife missed some, and on the last evening: never the same thing every day", () => {
    const asked: string[][] = [], ends = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const w = copy(mid), them = athome(w).filter((q) => q.id !== w.leader && !q.bite), p = them[k % them.length];
      w.seed += k;
      w.dice = (w.dice + k * 7919) >>> 0;
      Object.assign(p, { bite: { at: w.t, where: "arm", days: 5, known: true, gone: false }, last: {}, out: null });
      const mine: string[] = [];
      for (let h = 0; h < 7 * 48 && !p.dead && !(p.bite && p.bite.gone); h++) {
        for (const c of w.calls.splice(0)) if (c.who.b === p.id && c.what.startsWith("bitten")) {
          mine.push(c.what);
          w.calls = [c];
          answer(w, c.id, 0);
        }
        w.calls = [];
        w.table = null;
        w.siege = null;
        // nobody's answering anything else, so nothing else is let run out
        w.home.stores.water = w.home.stores.food = 60;
        pass(w, 0.5);
      }
      asked.push(mine);
      ends.add(p.dead ? p.dead.how : p.bite?.gone ? "cut out" : "?");
    }
    expect(Math.max(...asked.map((l) => l.length))).toBeLessThanOrEqual(3);
    expect(new Set(asked.map((l) => l.join(" ")))).toEqual(new Set(["bitten", "bitten bitten_again", "bitten bitten_again bitten_last"]));
    expect([...ends].filter((e) => !["cut out", "walked", "fever", "table"].includes(e))).toEqual([]);
    expect(ends.has("cut out") && ends.has("walked")).toBe(true);
  });
});

describe("somebody lying ill", () => {
  it("gets the first of what's brought home as it comes through the gate, and everybody hears when the fever breaks", () => {
    const w = newWorld({ seed: 4, hard: 1, chipped: false }), nell = w.people.nell, was = nell.sick;
    w.calls = [];
    w.home.stores.medicine = 0;
    const g = send(w, { people: ["wen", "kit"], to: { kind: "place", id: "chemist", at: [0, 0] }, why: "medicine", how: "quietly", trouble: "call" })!;
    w.t += 6;
    Object.assign(g, { state: "back", got: { ...g.got, medicine: 6 } });
    home(w, g);
    expect(nell.sick).toBeLessThan(was - 20);
    expect(w.home.stores.medicine).toBe(5);
    expect(w.news.find((n) => n.kind === "in")!.says).toMatch(/back with 6 medicine\. .*Nell/);
    // brought twice in a day, it's still only the one dose
    const now = nell.sick;
    firstOfIt(w);
    expect(nell.sick).toBe(now);
    for (let k = 0; k < 6 && nell.sick; k++) {
      w.t += 18;
      daysLives(w);
    }
    expect(nell.sick).toBe(0);
    expect(w.news.filter((n) => n.who === "nell" && n.kind === "life").length).toBe(1);
  });
});
