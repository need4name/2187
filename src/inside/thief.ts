// Somebody light on their feet in somebody else's yard. They work out where every lantern's going to be pointing for the
// next half a minute, and each time they're somewhere else. This is who goes when you leave them to it, and who the
// tests send over the wall.
import { WORTH } from "../world/camps";
import type { World } from "../world/types";
import { beside, between, doorIs, gridOf, inReach, OPEN, reach, SHUT, sides, sound, straight, WALL } from "./floor";
import { filling, guardSees, locked, outdoors, personOf, pickTurns, roomIn, roundAhead, standing, strikeOdds } from "./rules";
import type { Door, Inside, Job, Mate } from "./types";

const AHEAD = 26;
export interface Lanterns {
  /** which tiles somebody keeping low would be seen on, turn by turn from now */
  lit: Uint8Array[];
  /** and where each of the ones carrying them will be */
  who: Map<number, number[]>;
  /** which of the doors they keep locked they'd notice if it stood open just then */
  door: Uint8Array[];
}
/** `open`: a door to count as open. Any other they keep locked is counted as shut, since it's pulled to by whoever goes through. */
export function lanterns(i: Inside, open?: Door): Lanterns {
  const g = gridOf({ ...i, doors: i.doors.map((d) => (d.kept && !d.gone && d !== open ? { ...d, open: false } : d)) } as Inside), n = i.w * i.h, lit = Array.from({ length: AHEAD + 1 }, () => new Uint8Array(n)), who = new Map<number, number[]>(), door = lit.map(() => new Uint8Array(i.doors.length)), known = new Map<number, number[]>(), close = new Map<number, number[]>();
  const near = (at: number) => {
    let l = close.get(at);
    if (!l) {
      const far = sound(g, at, 2.01);
      l = [];
      for (let t = 0; t < n; t++) if (far[t] <= 2) l.push(t);
      close.set(at, l);
    }
    return l;
  };
  const from = (at: number, face: number) => {
    const k = at * 4 + face;
    let l = known.get(k);
    if (!l) {
      l = [];
      for (let t = 0; t < n; t++) if (straight(i.w, at, t) <= 7.1 && guardSees(i, g, { at, face }, t, true)) l.push(t);
      known.set(k, l);
    }
    return l;
  };
  for (const o of standing(i)) {
    if (o.kind !== "guard" || !o.is || !o.seen) continue;
    const l = [{ at: o.at, face: o.face }, ...roundAhead(i, o, AHEAD)], sure = l.length > 1;
    who.set(o.id, l.map((q) => q.at));
    for (let k = 1; k <= AHEAD; k++) {
      const q = l[Math.min(k - 1, l.length - 1)];
      // one who's heard something, or has nowhere to be, might look any way at all
      for (const face of sure ? [q.face] : [0, 1, 2, 3]) for (const t of from(q.at, face)) lit[k][t] = 1;
      // and near enough to hear a full bag creak is too near
      for (const at of [q.at, l[Math.min(k, l.length - 1)].at]) for (const t of near(at)) lit[k][t] = 1;
      i.doors.forEach((d, n) => {
        if (d.kept && (sure ? [q.face] : [0, 1, 2, 3]).some((face) => guardSees(i, g, { at: q.at, face }, d.a) || guardSees(i, g, { at: q.at, face }, d.b))) door[k][n] = 1;
      });
    }
  }
  return { lit, who, door };
}

export interface Next {
  way: number[];
  job: Job | null;
  /** what they've got their eye on, so nobody else goes for it too */
  on: string | null;
}
/** What one of them does this turn. `after`: what they're about: taking things, getting out, or only keeping out of sight. */
export function creepOn(w: World, m: Mate, l: Lanterns, after: "take" | "out" | "hide", taken: Set<string>, left: Set<string>, bold: number, going: Set<number> = new Set()): Next {
  const i = w.inside!, g = gridOf(i), n = i.w * i.h, sleepers = standing(i).filter((o) => o.is === 0 || o.kind !== "guard"), room = roomIn(w, m);
  const shut = (t: number, b: number) => i.doors.find((d) => (d.a === t && d.b === b) || (d.a === b && d.b === t))!, full = new Set([...i.mates.filter((q) => q !== m && !q.out).map((q) => q.at), ...sleepers.map((o) => o.at), ...going]);
  // everywhere they could be, turn by turn, without ever stepping into the light: a tile and a time is one number
  const via = new Int32Array((AHEAD + 1) * n).fill(-2), open = [m.at], from: number[] = [], to: number[] = [];
  via[m.at] = -1;
  for (let q = 0; q < open.length; q++) {
    const s = open[q], k = Math.floor(s / n), t = s % n, go = (b: number, turns: number, d?: Door) => {
      const z = (k + turns) * n + b;
      if (d?.kept && l.door[Math.min(AHEAD, k + 1)][i.doors.indexOf(d)]) return; // they'd see it move
      if (k + turns > AHEAD || l.lit[k + turns][b] || (turns === 2 && l.lit[k + 1][t])) return;
      from.push(s);
      to.push(z);
      if (via[z] !== -2) return;
      via[z] = s;
      open.push(z);
    };
    go(t, 1);
    for (const b of sides(g, t)) {
      const what = between(g, t, b);
      if (g.solid[b] || full.has(b) || (what !== OPEN && what !== SHUT) || sleepers.some((o) => straight(i.w, o.at, b) < 1.6)) continue;
      if (what === OPEN) go(b, 1);
      else if (!locked(i, shut(t, b), t)) go(b, 2, shut(t, b));
    }
  }
  // and of those, the ones that aren't a dead end
  const good = new Uint8Array(via.length);
  for (let t = 0; t < n; t++) if (via[AHEAD * n + t] !== -2) good[AHEAD * n + t] = 1;
  for (let q = from.length - 1; q >= 0; q--) if (good[to[q]]) good[from[q]] = 1;

  let best = -1, most = 0, job: Job | null = null, on: string | null = null;
  const stays = (s: number, turns: number) => !!good[s + Math.min(2, turns) * n], better = (worth: number, s: number, turns: number, j: Job | null, name: string) => {
    const score = worth / (Math.floor(s / n) + turns + 4);
    if (score <= most || left.has(name) || taken.has(name)) return;
    most = score;
    best = s;
    job = j;
    on = name;
  };
  const { far } = reach(g, [m.at], (a, b, what) => ((what === OPEN || (what === SHUT && !locked(i, shut(a, b), a))) && !g.solid[b] ? 1 : Infinity)); // where they could get to with nobody about
  for (const s of open) {
    const k = Math.floor(s / n), t = s % n;
    if (k > AHEAD - 3 || !good[s]) continue;
    if (after === "hide") {
      // along the street a bit, out of the way of the gate
      if (!outdoors(i, t) || i.room[t] !== i.room[m.at] || l.lit.some((q) => q[t]) || i.doors.some((d) => straight(i.w, d.a, t) < 1.6 || straight(i.w, d.b, t) < 1.6)) continue;
      best = s;
      break;
    }
    if (after === "out") {
      if (!outdoors(i, t)) continue;
      best = s;
      on = "out";
      break;
    }
    const near = sleepers.some((o) => straight(i.w, o.at, t) < 2.6) ? 0 : 1; // nobody sane goes through the drawers next to somebody's bed
    if (room >= 1) for (const p of i.piles) {
      if (p.much <= 0 || !i.seen[p.at] || !inReach(g, t, p.at)) continue;
      const f = filling(w, m, p, "fill");
      if (f.much < 1 || !stays(s, f.turns)) continue;
      // whatever's worth the climb: nobody carries water past a rack of ammunition
      const worth = p.key ? 60 : p.implant ? 30 : p.paper ? 14 : Math.min(36, f.much * WORTH[p.of as "food"] * 0.8) * (p.of === i.want ? 1.5 : 1);
      better(worth * near, s, f.turns, { do: "fill", on: i.piles.indexOf(p), turns: f.turns }, `pile:${p.at}`);
    }
    for (const d of i.doors) {
      if ((d.a !== t && d.b !== t) || doorIs(d) || !locked(i, d, t)) continue;
      const turns = pickTurns(w, personOf(w, m), d), beyond = d.a === t ? d.b : d.a;
      if (!turns || far[beyond] < Infinity || !stays(s, turns)) continue;
      better(i.rooms[i.room[beyond]]?.name === "the store" ? 90 : outdoors(i, beyond) ? 50 : 26, s, turns, { do: "pick", on: i.doors.indexOf(d), turns }, `door:${i.doors.indexOf(d)}`);
    }
    if (!i.seen[t] && i.room[t] > 1 && !sleepers.some((o) => o.seen && i.room[o.at] === i.room[t])) better(10 * near, s, 0, null, `room:${i.room[t]}`);
    // one of their own, if they've been got hold of, before anything on a shelf
    if (i.held && i.seen[i.held.at] && straight(i.w, t, i.held.at) < 1.6 && between(g, t, i.held.at) !== WALL) better(150, s, 0, null, "held");
    // somebody who won't shift: from behind, when there's nothing else for it
    if (bold > 12) for (const [id, at] of l.who) {
      const o = i.others.find((z) => z.id === id)!, there = at[Math.min(k, at.length - 1)];
      if (o.is < 2 && beside(g, t, there) && strikeOdds(w, personOf(w, m), o) > 0.5) better(bold, s, 1, { do: "strike", on: id, turns: 1 }, `who:${id}`);
    }
  }
  if (best === m.at) return { way: [], job, on };
  // nothing to be had just now: keep still if that'll do, or else go wherever stays dark, or dark for longest
  if (best < 0) {
    on = null;
    if (via[m.at + n] !== -2 && good[m.at + n]) return { way: [], job: null, on };
    best = [...open].reverse().find((s) => good[s]) ?? open[open.length - 1];
    if (best === m.at) return { way: [], job: null, on };
  }
  const steps: number[] = [];
  for (let s = best; s >= 0 && s !== m.at; s = via[s]) steps.push(s);
  const first = steps[steps.length - 1] % n;
  return { way: first === m.at ? [] : [first], job: null, on };
}
