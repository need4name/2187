import { describe, expect, it } from "vitest";
import { makeRng } from "../lineage/rng";
import { play } from "./player";
import { situation } from "../../tools/world/situations";
import { actsIn, actsOn, plainWords } from "../tell/blocks";
import { page } from "../tell/pages";
import { view, type View } from "../tell/view";
import { EVENTS } from "../world/calls";
import { PLACE } from "../world/content";
import { die } from "../world/lives";
import { athome, canGo } from "../world/people";
import { newWorld } from "../world/start";
import { arrive, send } from "../world/trips";
import { GOODS, type Call } from "../world/types";
import { act, newGame, pass } from "./acts";
import { floorOf, indoorsBeat } from "./indoors";
import type { Game } from "./types";

/** Everything somebody could touch right now. */
export function touchable(v: View): string[] {
  const out = [...actsIn(v.line), ...v.faces.filter((f) => f.act && !f.off).map((f) => f.act!), ...(v.tiles ?? []).map((t) => t.act), ...v.tags.filter((t) => !t.off).map((t) => t.act), ...(v.note ? actsIn(v.note.words) : [])];
  if (v.big.act && !v.big.off) out.push(v.big.act);
  if (v.small) out.push(v.small.act);
  // a page covers what's under it
  if (v.sheet) return [...actsOn(v.sheet), ...(v.shut ? [v.shut] : [])];
  return out;
}
/** Every word on the screen. */
function said(v: View): string[] {
  const out = [v.line, v.today, v.said, v.big.word, v.small?.word ?? "", ...v.facts.map((f) => f.says), ...v.faces.flatMap((f) => [f.name, f.says]), ...(v.tiles ?? []).flatMap((t) => [t.name, t.says]), ...v.tags.flatMap((t) => [t.word, t.says ?? ""]), v.note?.words ?? "", v.note?.where ?? ""];
  if (v.sheet) out.push(...JSON.stringify(v.sheet).match(/"(?:title|under|words|soft|says|name|word|why|much)":"((?:[^"\\]|\\.)*)"/g)!.map((x) => JSON.parse(`{${x}}`)).map((o) => Object.values(o)[0] as string));
  return out.filter(Boolean);
}
const WRONG = /undefined|NaN|\bnull\b|Infinity|\{\w+\}|\[object|\s{2,}|\.\.(?!\.)|,\.|\s[.,]|\ba [aeio]\w|\bnone more\b/;
function check(g: Game) {
  const v = view(g);
  for (const s of said(v)) if (WRONG.test(plainWords(s))) throw new Error(`that isn't English: "${s}" (${v.sheet?.id ?? v.mode})`);
  for (const k of GOODS) expect(g.w.home.stores[k], k).toBeGreaterThanOrEqual(0);
  expect(Number.isFinite(g.w.t)).toBe(true);
  return v;
}
/** Some while in: a world that's been lived in, and one that's older. */
const lived = (days: number, seed = 11) => {
  const w = newWorld({ seed, hard: 1, chipped: true, first: "saved" }), r = makeRng(seed);
  play(w, days, "careful", () => r.next());
  return newGame(w);
};

describe("every link", () => {
  for (const [name, days] of [["on the first morning", 0], ["after three weeks", 21], ["after half a year", 180]] as const)
    it(`goes somewhere, ${name}`, () => {
      const start = lived(days);
      start.w.calls = [];
      if (!start.w.home.implants.length) start.w.home.implants.push({ kind: "eyes", make: "Helix", grade: 1, from: "taken", odd: false, looked: false });
      start.w.radio = true;
      Object.assign(start.w.home.stores, { timber: 90, parts: 90 });
      const seen = new Set<string>(), todo: { id: string }[] = ["home", "people", "stores", "works", "wall", "camps", "found", "report", "saves", "town", "metal", "spirits"].map((id) => ({ id })), kinds = new Set<string>();
      while (todo.length) {
        const { id } = todo.shift()!;
        if (seen.has(id)) continue;
        seen.add(id);
        const g = structuredClone(start);
        act(g, `open:${id}`);
        const s = page(g, id);
        expect(s, id).not.toBeNull();
        check(g);
        for (const a of actsOn(s!)) {
          if (a.startsWith("open:")) todo.push({ id: a.slice(5) });
          kinds.add(a.split(":")[0]);
          const h = structuredClone(g);
          act(h, a);
          check(h);
        }
      }
      for (const k of ["job", "start", "go", "talk", "stake", "sun"]) if (days || k !== "talk") expect(kinds, k).toContain(k);
    });
  it("every situation can be answered from the note, and every answer leaves the screen in order", () => {
    const start = lived(40, 5);
    start.w.calls = [];
    for (const id of Object.keys(EVENTS)) {
      const { w, c } = situation(start.w, id), g: Game = { ...structuredClone(start), w };
      if (!c || !w.calls.length) continue;
      const v = check(g);
      expect(v.mode).toBe("asked");
      expect(v.tags.length, id).toBeGreaterThan(0);
      for (const t of v.tags) {
        const h = structuredClone(g);
        act(h, t.act);
        check(h);
      }
    }
  });
  it("every answer gets something back, whichever way the dice fall", () => {
    // these open the board, take over the wall, or finish the story, and that's their answer
    const start = lived(40, 5), quiet = new Set<string>(), itself = /^(board|takewall|tieup|startup|goes |strain all -[34]0$)/;
    start.w.calls = [];
    for (const id of Object.keys(EVENTS)) {
      const { w, c } = situation(start.w, id);
      for (const [k, t] of (c?.tags ?? []).entries()) for (let d = 0; d < 6 && !itself.test(t.do); d++) {
        const g: Game = { ...structuredClone(start), w: structuredClone(w) };
        g.w.dice = (g.w.dice * 31 + d * 7919) >>> 0;
        g.ui.told = g.w.t;
        act(g, `answer:${c!.id}:${k}`);
        const goes = g.w.calls.length || g.w.table || g.w.siege?.played || g.w.over || g.ui.plan || g.ui.pages.length;
        if (!g.w.passing && !g.ui.saying && !goes) quiet.add(`${id}: ${t.word}`);
        else if (g.w.passing && !goes && !view(g).note?.words) quiet.add(`${id}: ${t.word}, and nobody sees it`);
      }
    }
    expect([...quiet]).toEqual([]);
  });
});

describe("nothing that can be pressed does nothing", () => {
  for (const [days, seed] of [[0, 3], [40, 5], [160, 2]])
    for (const waiting of [false, true])
      it(`on any page, ${days} days in${waiting ? ", with somebody waiting for an answer" : ""}`, () => {
        const start = lived(days, seed), dull: string[] = [], seen = new Set<string>(), kinds = new Set<string>();
        start.w.calls = [];
        const asked = () => Object.keys(EVENTS).map((id) => situation(start.w, id).w).find((w) => w.calls.length === 1 && !w.table && !w.siege && !w.inside)!;
        const g: Game = waiting ? { ...start, w: asked() } : start, todo: Game[] = [];
        const first = structuredClone(g);
        act(first, "open:home");
        todo.push(first);
        while (todo.length) {
          const at = todo.pop()!, v = view(at), was = JSON.stringify([at.w, at.ui]);
          for (const a of new Set(v.sheet ? actsOn(v.sheet) : [])) {
            // one of each kind of thing on each kind of page is enough, but every page is opened once
            const kind = `${v.sheet!.id.split(":")[0]} ${a.split(":").slice(0, 2).join(":")}`;
            if (a.startsWith("open:") ? seen.has(a) : kinds.has(kind)) continue;
            (a.startsWith("open:") ? seen : kinds).add(a.startsWith("open:") ? a : kind);
            const h = structuredClone(at);
            act(h, a);
            if (JSON.stringify([h.w, h.ui]) === was && !/^(save|load|export|import|title|sound)/.test(a)) dull.push(`${a} on ${v.sheet!.id}`);
            check(h);
            if (a.startsWith("open:") && seen.size < 90) todo.push(h);
          }
        }
        expect(dull).toEqual([]);
        expect(seen.size).toBeGreaterThan(20);
      });
});

describe("pressing whatever's there", () => {
  for (const seed of [1, 2, 3, 4])
    it(`never breaks (${seed})`, () => {
      const g = newGame(newWorld({ seed, hard: 1, chipped: seed % 2 === 0 })), r = makeRng(seed * 77), used = new Set<string>();
      let same = 0;
      for (let i = 0; i < 2600 && !g.w.over; i++) {
        const v = check(g), l = touchable(v).filter((a) => !/^(save|load|export|title)/.test(a)), f = g.w.inside;
        // indoors most of what you touch is the floor
        if (f) for (let k = 0; k < 6; k++) l.push(`in:tap:${r.int(0, f.w * f.h - 1)}${r.chance(0.3) ? `:${r.int(0, f.doors.length - 1)}` : ""}`);
        expect(l.length, `nothing to touch on ${v.sheet?.id ?? v.mode}`).toBeGreaterThan(0);
        const a = l[Math.floor(r.next() * l.length)], was = g.w.t;
        used.add(a.split(":")[0]);
        act(g, a);
        for (let k = 0; k < 14 && g.ui.run; k++) pass(g, 0.5);
        for (let k = 0; k < 60 && g.w.inside && g.ui.indoors?.run; k++) {
          indoorsBeat(g, 0.4);
          if (g.w.inside) floorOf(g);
          check(g);
        }
        same = g.w.t === was ? same + 1 : 0;
      }
      expect(g.w.t).toBeGreaterThan(24);
      expect(used.size).toBeGreaterThan(12);
    });
});

/** What a sensible person would say, without taking anything on themselves. */
const sensible = (c: Call) => {
  const can = c.tags.map((t, i) => ({ t, i })).filter(({ t }) => t.do !== "board" && t.do !== "takewall");
  return (can.find(({ t }) => t.best) ?? can[0]).i;
};
describe("a group nobody comes back from", () => {
  it("is only late, as far as anybody at home knows, until it's too late to be only late", () => {
    const g = lived(4, 9), { w } = g;
    w.calls = [];
    w.parties = [];
    w.siege = null;
    w.radio = true;
    const who = athome(w).filter((q) => canGo(w, q) && q.id !== w.leader).slice(0, 2), p = send(w, { to: { kind: "place", id: "chemist", at: PLACE.chemist.stand }, people: who.map((q) => q.id), why: "medicine", how: "quietly", trouble: "call" })!;
    for (const q of who) die(w, q, "outside");
    expect(p.people).toEqual([]);
    const v = check(g);
    expect(v.tiles!.find((t) => t.id === p.id)).toMatchObject({ who: who[0].id, with: [who[1].id] });
    // everything there is to press about them
    for (const a of [`look:party:${p.id}`, `open:party:${p.id}`, `party:${p.id}:home`, `walk:${p.id}`]) {
      const h = structuredClone(g);
      act(h, a);
      for (const b of touchable(check(h))) {
        const k = structuredClone(h);
        act(k, b);
        check(k);
      }
    }
    for (let k = 0; k < 60 && w.parties.includes(p); k++) {
      for (const c of [...w.calls]) act(g, `answer:${c.id}:${sensible(c)}`);
      if (w.table) act(g, "table:leave");
      act(g, "sun");
      for (let i = 0; i < 40 && g.ui.run; i++) pass(g, 0.5);
      check(g);
    }
    expect(w.parties).not.toContain(p);
    expect(w.news.find((n) => /come back from/.test(n.says))!.says).toMatch(new RegExp(`${who[0].name} and ${who[1].name} haven't come back`));
  });
});

describe("taking them in yourself", () => {
  const atTheDoor = (seed: number, id: string, n = 3) => {
    const g = lived(3, seed), { w } = g;
    w.calls = [];
    w.parties = [];
    w.siege = null;
    const p = send(w, { to: { kind: "place", id, at: PLACE[id].stand }, people: athome(w).filter((q) => canGo(w, q)).slice(0, n).map((q) => q.id), why: "medicine", how: "quietly", trouble: "call" })!;
    arrive(w, p, true);
    return { g, w, p };
  };
  const wait = (g: Game, most = 4000) => {
    let k = 0;
    while (g.w.inside && g.ui.indoors?.run && k++ < most) indoorsBeat(g, 0.4);
    return k;
  };
  it("always asks when you've walked there with them, and in they go", () => {
    const { g, w, p } = atTheDoor(3, "hospital"), t = view(g).tags.find((q) => q.act.startsWith("inside:"))!;
    expect(t).toBeTruthy();
    act(g, t.act);
    const v = check(g);
    expect(v.mode).toBe("inside");
    expect(v.faces.map((f) => f.who)).toEqual(p.people);
    expect(floorOf(g)!.mates).toHaveLength(p.people.length);
    // time stands still for everybody else, and nothing else can be done meanwhile
    const was = w.t;
    act(g, "sun");
    act(g, "open:home");
    pass(g, 3);
    expect(w.t).toBe(was);
    expect(check(g).mode).toBe("inside");
  });
  it("can be left to them, and comes out in the bags they walk home with", () => {
    let brought = 0;
    for (const id of ["hospital", "surgery_perry", "food_hanover", "pub_high"]) {
      const { g, w, p } = atTheDoor(5, id), t = view(g).tags.find((q) => q.act.startsWith("inside:"));
      if (!t) continue;
      const before = GOODS.map((k) => (w.places[id].left[k] ?? 0) + (p.got[k] ?? 0)).reduce((a, b) => a + b, 0);
      act(g, t.act);
      act(g, "in:out");
      act(g, check(g).tags.find((q) => q.act === "in:leave")!.act);
      expect(wait(g)).toBeLessThan(4000);
      expect(w.inside).toBeNull();
      expect(g.ui.indoors).toBeNull();
      expect(check(g).mode).not.toBe("inside");
      expect(Math.round(GOODS.map((k) => (w.places[id].left[k] ?? 0) + (p.got[k] ?? 0)).reduce((a, b) => a + b, 0))).toBe(Math.round(before));
      brought += GOODS.reduce((n, k) => n + (p.got[k] ?? 0), 0);
      // and home they come, by the same clock as anybody else
      for (let k = 0; k < 200 && w.parties.includes(p); k++) {
        for (const c of [...w.calls]) act(g, `answer:${c.id}:${sensible(c)}`);
        if (w.table) act(g, "table:leave");
        act(g, "sun");
        pass(g, 3);
      }
      expect(w.parties).not.toContain(p);
    }
    expect(brought).toBeGreaterThan(0);
  });
  it("goes on from where it was after being put away half way through", () => {
    const { g, w } = atTheDoor(8, "hospital"), t = view(g).tags.find((q) => q.act.startsWith("inside:"))!;
    act(g, t.act);
    act(g, "in:out");
    act(g, "in:leave");
    for (let k = 0; k < 12; k++) indoorsBeat(g, 0.4);
    expect(w.inside).toBeTruthy();
    const again = newGame(JSON.parse(JSON.stringify(w)));
    expect(check(again).mode).toBe("inside");
    expect(floorOf(again)!.mates.map((m) => m.trail[m.trail.length - 1])).toEqual(floorOf(g)!.mates.map((m) => m.trail[m.trail.length - 1]));
    act(again, "in:out");
    act(again, "in:leave");
    expect(wait(again)).toBeLessThan(4000);
    expect(again.w.inside).toBeNull();
  });
});
describe("letting the days go by", () => {
  it("goes for days at a time once things are steady, and says what happened", () => {
    const g = lived(130, 8);
    let days = 0, stops = 0;
    for (let i = 0; i < 45 && days < 60 && !g.w.over; i++) {
      const from = g.w.t;
      for (let k = 0; k < 8 && g.w.calls.length; k++) act(g, `answer:${g.w.calls[0].id}:${sensible(g.w.calls[0])}`);
      if (g.w.table) act(g, "table:leave");
      if (g.w.siege?.played) {
        // a bad night: leave it to them, and see it out
        act(g, "siege:leave");
        for (let k = 0; k < 400 && g.w.siege; k++) {
          act(g, g.w.siege.done ? "siege:over" : "siege:go");
          pass(g, 1);
        }
        expect(g.w.siege).toBeNull();
      }
      act(g, "shut");
      act(g, "sun:days");
      for (let k = 0; k < 4000 && g.ui.run; k++) pass(g, 0.5);
      days += (g.w.t - from) / 24;
      stops++;
      check(g);
    }
    expect(days).toBeGreaterThan(50);
    expect(days / stops).toBeGreaterThan(2.5);
  });
});
