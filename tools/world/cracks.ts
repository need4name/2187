// Can it be done? For every camp, by day and by night: is there any way at all for the best thief you've got to get into
// the store, fill a bag and get out again without once being looked at? This one knows where every guard will be for the
// next few hundred turns, which nobody playing does. npx vite-node tools/world/cracks.ts [each] [hour]
import { beside, between, gridOf, inReach, OPEN, SHUT, sides, straight } from "../../src/inside/floor";
import { overTheWall } from "../../src/inside/raid";
import { filling, guardSees, lightness, outdoors, personOf, pickTurns, roundAhead } from "../../src/inside/rules";
import type { Door, Inside } from "../../src/inside/types";
import { makeRng } from "../../src/lineage/rng";
import { play } from "../../src/game/player";
import { able, athome, canGo } from "../../src/world/people";
import { newWorld } from "../../src/world/start";
import { send } from "../../src/world/trips";
import type { World } from "../../src/world/types";

const each = Number(process.argv[2] ?? 8), hour = Number(process.argv[3] ?? 1), LONG = 420;

/** The fewest turns it could be done in by going through these doors, one after another; or nothing. */
function soonest(w: World, i: Inside, from: number, late: number, through: Door[]): number | null {
  const m = i.mates[0], p = personOf(w, m), n = i.w * i.h, open: Inside = { ...i, doors: i.doors.map((d) => (through.includes(d) ? { ...d, lock: 0, open: true } : d)) }, g = gridOf(open);
  const picks = through.map((d) => pickTurns(w, p, d));
  if (picks.some((k) => k === null)) return null;
  const guards = i.others.filter((o) => o.is === 1).map((o) => [{ at: o.at, face: o.face }, ...roundAhead(i, o, LONG)]), asleep = i.others.filter((o) => o.is === 0);
  const looks = new Map<number, Uint8Array>(), lookFrom = (at: number, face: number) => {
    let l = looks.get(at * 4 + face);
    if (!l) {
      l = new Uint8Array(n);
      for (let t = 0; t < n; t++) if (straight(i.w, at, t) <= 1.5 || guardSees(open, g, { at, face }, t, true)) l[t] = 1;
      looks.set(at * 4 + face, l);
    }
    return l;
  };
  // where they'd be seen, or heard, at the end of each turn: guards look before they move
  const bad = (k: number, t: number) => guards.some((l) => lookFrom(l[Math.min(k - 1, l.length - 1)].at, l[Math.min(k - 1, l.length - 1)].face)[t] || straight(i.w, l[Math.min(k, l.length - 1)].at, t) <= 1.5) || asleep.some((o) => straight(i.w, o.at, t) < 1.6);
  const piles = i.piles.filter((q) => q.much > 0 && i.rooms[i.room[sides(gridOf(i), q.at)[0]] ?? i.room[q.at]]?.name !== "their yard" && i.room[q.at] >= 0).filter((q) => q.at / i.w < 12);
  const fill = Math.min(6, Math.max(...piles.map((q) => filling(w, m, q, "fill").turns), 1)), ends = [...picks.map((_, k) => picks.slice(0, k + 1).reduce((a, b) => a! + b!, 0)!)], last = (ends[ends.length - 1] ?? 0) + fill;
  let now = Array.from({ length: last + 1 }, () => new Uint8Array(n)), next = now.map(() => new Uint8Array(n)), after = now.map(() => new Uint8Array(n));
  now[0][from] = 1;
  const store = new Set(i.room.flatMap((r, t) => (i.rooms[r]?.name === "the store" ? [t] : []))), handy = new Uint8Array(n);
  for (const t of store) if (piles.some((q) => inReach(g, t, q.at))) handy[t] = 1;
  for (let k = late; k < LONG - 2; k++) {
    for (let s = 0; s <= last; s++) for (let t = 0; t < n; t++) {
      if (!now[s][t]) continue;
      if (s === last && outdoors(i, t)) return k;
      if (!bad(k + 1, t)) {
        next[s][t] = 1;
        const at = ends.findIndex((e) => s < e);
        if (at >= 0 ? through[at].a === t || through[at].b === t : s < last && handy[t]) next[s + 1][t] = 1;
      }
      for (const b of sides(g, t)) {
        const what = between(g, t, b);
        if (g.solid[b] || (what !== OPEN && what !== SHUT) || i.room[b] < 0) continue;
        const d = i.doors.find((q) => (q.a === t && q.b === b) || (q.a === b && q.b === t));
        if (d && through.includes(d) && s < ends[through.indexOf(d)]) continue;
        if (d && !through.includes(d) && d.lock > 0) continue;
        if (what === OPEN ? !bad(k + 1, b) : !bad(k + 1, t) && !bad(k + 2, b)) (what === OPEN ? next : after)[s][b] = 1;
      }
    }
    [now, next, after] = [next, after, now];
    for (const l of after) l.fill(0);
    if (!now.some((l) => l.some((x) => x)) && !next.some((l) => l.some((x) => x))) return null;
  }
  return null;
}

const base = newWorld({ seed: 21, hard: 1, chipped: true }), r = makeRng(21);
play(base, 40, "careful", () => r.next());
Object.assign(base, { calls: [], siege: null, table: null, parties: [] });
console.log("camp".padEnd(10), "guards  front  turns   back  turns   either way");
for (const id of Object.keys(base.camps)) {
  const sum = { n: 0, guards: 0, front: 0, frontTurns: 0, back: 0, backTurns: 0, any: 0 };
  for (let k = 0; k < each; k++) {
    const w = structuredClone(base);
    w.dice = w.dice * 31 + k * 7919;
    w.seed = base.seed + k; // a different floor every time
    w.t = 41 * 24 + hour;
    const thief = athome(w).filter((q) => canGo(w, q)).sort((a, b) => able(w, b, "hands", "lockwork") + lightness(w, b) - able(w, a, "hands", "lockwork") - lightness(w, a))[0];
    const g = send(w, { to: { kind: "camp", id, at: [0, 0] }, people: [thief.id], why: "raid", how: "quietly", trouble: "call" } as never);
    if (!g) continue;
    g.state = "there";
    const i = overTheWall(w, g), name = (t: number) => i.rooms[i.room[t]]?.name, joins = (a: string, b: string) => i.doors.find((d) => (name(d.a) === a && name(d.b) === b) || (name(d.a) === b && name(d.b) === a));
    const gate = joins("the street", "their yard"), inner = joins("their yard", "the store"), rear = joins("round the back", "the store"), here = i.mates[0].at;
    const f = gate && inner ? soonest(w, i, here, 1, [gate, inner].filter((d) => d.lock > 0)) : null, b = rear ? soonest(w, i, name(rear.a) === "round the back" ? rear.a : rear.b, 7, [rear]) : null;
    sum.n++;
    sum.guards += i.others.filter((o) => o.is === 1).length;
    if (f !== null) (sum.front++, (sum.frontTurns += f));
    if (b !== null) (sum.back++, (sum.backTurns += b));
    if (f !== null || b !== null) sum.any++;
  }
  const pc = (x: number) => `${Math.round((x / Math.max(1, sum.n)) * 100)}%`.padStart(5);
  console.log(id.padEnd(10), (sum.guards / sum.n).toFixed(1).padStart(5), " ", pc(sum.front), (sum.frontTurns / Math.max(1, sum.front)).toFixed(0).padStart(5), " ", pc(sum.back), (sum.backTurns / Math.max(1, sum.back)).toFixed(0).padStart(5), "      ", pc(sum.any));
}
void beside;
