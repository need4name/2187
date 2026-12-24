import { describe, expect, it } from "vitest";
import { play } from "../../tools/world/player";
import { makeRng } from "../lineage/rng";
import { pass } from "./advance";
import { DECKS, EVENTS, answer, put } from "./calls";
import { athome, ours } from "./people";
import { DOES, holds, read, type Step } from "./script";
import { newWorld } from "./start";
import { PAIRS } from "./story";
import type { World } from "./types";

const copy = (w: World): World => structuredClone(w);
/** Anything that isn't a proper number, or a word that never got filled in. */
function wrong(x: unknown, at = "world", out: string[] = []): string[] {
  if (typeof x === "number") {
    if (!Number.isFinite(x)) out.push(at);
  } else if (typeof x === "string") {
    if (/undefined|NaN|\[object|\{\w+\}/.test(x) && !/\.do$|\.then$/.test(at)) out.push(`${at}: ${x}`);
  } else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) wrong(v, `${at}.${k}`, out);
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
      for (const q of [e.when, ...(e.tags ?? []).flatMap((t) => [t.if, typeof t.best === "string" ? t.best : undefined])]) if (q) holds(mid, q.replace(/them/g, "pool"));
      expect(e.says.length, id).toBeGreaterThan(0);
      if (id !== "talk") for (const s of e.says) expect(s.length, `${id} says nothing`).toBeGreaterThan(8);
    }
    expect(bad).toEqual([]);
  });
  it("keeps the apostrophes in what people say", () => {
    expect(read("mood 7 'We're at the end of the table'; like them 3 'Bea's idea'; say 'It's the wolves' tree, isn't it' a")).toEqual([
      { verb: "mood", args: ["7", "We're at the end of the table"], blocks: [] },
      { verb: "like", args: ["them", "3", "Bea's idea"], blocks: [] },
      { verb: "say", args: ["It's the wolves' tree, isn't it", "a"], blocks: [] },
    ]);
  });
});

describe("every situation, and every answer to it", () => {
  const all = Object.entries(EVENTS), missed: Record<string, string[]> = {};
  for (const [name, w0] of [["mid", mid], ["late", late]] as const)
    it(`can be put to you and answered (${name})`, () => {
      const never: string[] = [], bad: string[] = [];
      for (const [id, e] of all) {
        const w = copy(w0), camp = e.camp ? (Object.values(w.camps).find((c) => !c.gone && (c.id === e.camp || c.temper === e.camp)) ?? Object.values(w.camps).find((c) => !c.gone && e.camp !== "boats"))?.id : id.match(/_(close|pool|station|baths|chapel|glass)$/)?.[1] ?? "pool";
        const k = camp ? w.camps[camp] : null, q = e.when ?? "", people = athome(w).filter((x) => x.id !== w.leader && x.born < 0);
        for (const x of Object.values(w.camps)) Object.assign(x, { gone: null, met: 2 });
        for (const f of q.match(/!flag:\w+/g) ?? []) w.flags[f.slice(6)] = 0;
        if (k) {
          k.war = /(^|[^!])war:them/.test(q) ? w.t - 50 : null;
          k.reasons = [{ why: "For the test", worth: Number(/like:them>(-?\d+)/.exec(q)?.[1] ?? /like:them<(-?\d+)/.exec(q)?.[1] ?? 20) + (/like:them</.test(q) ? -6 : 6), fades: 0.1 }];
          if (/pact:them-defence/.test(q) && !/!pact:them-defence/.test(q)) k.pacts.push({ kind: "defence", since: w.t });
          if (/!pact:them/.test(q)) k.pacts = [];
          if (/owes:them</.test(q)) k.owes = -3;
          const knows = /knows:them-(\w+)/.exec(q);
          if (knows) k.uncovered.push(knows[1]);
        }
        const toCamp = /creepin|stormin|knock/.test(JSON.stringify(e.tags ?? [])) || /^(talk|meet_)/.test(id);
        for (const g of w.parties) for (const p of g.people) if (w.people[p]) w.people[p].out = null;
        const out = people.slice(0, 3);
        w.parties = [{ id: "g1", people: out.map((x) => x.id), to: { kind: toCamp ? "camp" : "place", id: toCamp ? camp! : "chemist", at: [0, 0] }, why: "medicine", how: "as usual", trouble: "call", left: w.t - 1, due: w.t + 3, state: "out", since: w.t - 1, far: 1.5, got: { ...w.home.stores }, keys: [], implants: [], papers: [], with: null, stay: 1, street: false, orders: null, behind: 0, late: false }];
        for (const x of out) x.out = "g1";
        // what a rule would have filled in before putting it to you
        const forced = !e.odds || e.odds === 0 ? Object.keys(DECKS.forced).includes(id) || e.odds === 0 : false;
        const given: Record<string, string> = !forced ? {} : {
          n: "4", party: "g1", side: "on the north side", about: "a dozen", days: "3", place: "the chemist's", hides: "likely", runs: "likely", fights: "somebody would get hurt", sleeps: "something might wake", clears: "they'd manage that", creeps: "likely", what: "4 food", trace: "", them: "station", other: "station", how: "by force", was: "Celia", one: "the tape", two: "the wire", p: `${PAIRS[0].a}|${PAIRS[0].b}`,
          ...Object.fromEntries([...new Set(JSON.stringify([e.says, e.where, e.tags]).match(/\{\w\}|\b[a-d]\b/g) ?? [])].map((x) => x.replace(/[{}]/g, "")).filter((x) => /^[a-dl]$/.test(x) && !e.who?.[x]).map((x, i) => [x, (id.startsWith("turns_") || (id === "born" && x === "c") ? people[3] : (people.slice(3)[i] ?? people[0])).id])),
        };
        const party = id in DECKS.street ? "g1" : undefined;
        // if nobody here fits the part, somebody else plays it
        const c = put(w, id, { who: given, camp, party }) ?? put(w, id, { who: { ...given, ...Object.fromEntries(Object.keys(e.who ?? {}).map((x, i) => [x, (people.slice(3)[i] ?? people[0]).id])) }, camp, party });
        if (!c) {
          never.push(id);
          continue;
        }
        bad.push(...wrong({ says: c.says, where: c.where, tags: c.tags.map((t) => [t.word, t.says]) }, id));
        if (c.tags.length && c.tags.filter((t) => t.best).length > 1) bad.push(`${id}: more than one answer most people would give`);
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
