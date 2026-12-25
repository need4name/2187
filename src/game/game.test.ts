import { describe, expect, it } from "vitest";
import { makeRng } from "../lineage/rng";
import { play } from "../../tools/world/player";
import { situation } from "../../tools/world/situations";
import { actsIn, actsOn, plainWords } from "../tell/blocks";
import { page } from "../tell/pages";
import { view, type View } from "../tell/view";
import { EVENTS } from "../world/calls";
import { newWorld } from "../world/start";
import { GOODS, type Call } from "../world/types";
import { act, newGame, pass } from "./acts";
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
});

describe("pressing whatever's there", () => {
  for (const seed of [1, 2, 3, 4])
    it(`never breaks (${seed})`, () => {
      const g = newGame(newWorld({ seed, hard: 1, chipped: seed % 2 === 0 })), r = makeRng(seed * 77), used = new Set<string>();
      let same = 0;
      for (let i = 0; i < 2600 && !g.w.over; i++) {
        const v = check(g), l = touchable(v).filter((a) => !/^(save|load|export|title)/.test(a));
        expect(l.length, `nothing to touch on ${v.sheet?.id ?? v.mode}`).toBeGreaterThan(0);
        const a = l[Math.floor(r.next() * l.length)], was = g.w.t;
        used.add(a.split(":")[0]);
        act(g, a);
        for (let k = 0; k < 14 && g.ui.run; k++) pass(g, 0.5);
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
describe("letting the days go by", () => {
  it("goes for days at a time once things are steady, and says what happened", () => {
    const g = lived(60, 8);
    let days = 0, stops = 0;
    for (let i = 0; i < 30 && days < 60 && !g.w.over; i++) {
      const from = g.w.t;
      for (let k = 0; k < 8 && g.w.calls.length; k++) act(g, `answer:${g.w.calls[0].id}:${sensible(g.w.calls[0])}`);
      if (g.w.table) act(g, "table:leave");
      act(g, "shut");
      act(g, "sun:days");
      for (let k = 0; k < 4000 && g.ui.run; k++) pass(g, 0.5);
      days += (g.w.t - from) / 24;
      stops++;
      check(g);
    }
    expect(days).toBeGreaterThan(50);
    expect(days / stops).toBeGreaterThan(2);
  });
});
