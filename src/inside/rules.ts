// Taking people through a building a turn at a time (bible 8). Everybody has something they've been told to do, and a
// turn moves all of it on a little: a few steps, a bag filling, a lock being worked. Then whatever heard that stirs, or
// wakes, or comes. Nothing's hidden that somebody standing there could know: what a noise will reach is worked out by the
// same sums that carry it. Works on the world it's given, and throws the world's own dice.
import data from "../content/world/inside.json";
import { hashSeed, makeRng } from "../lineage/rng";
import { isDark, outIn } from "../world/calendar";
import { KINDS, N, PLACE } from "../world/content";
import { clamp, dice, sum } from "../world/dice";
import { bite, cools, wound } from "../world/fights";
import { free } from "../world/held";
import { noStores } from "../world/home";
import { able, against, hasMark, learn, skill, stat, strainOn } from "../world/people";
import { wentOff } from "../world/lent";
import { canCarry, emptied, partyPeople, type Search } from "../world/places";
import { GOODS, type Good, type Party, type Person, type Place, type World } from "../world/types";
import { beside, between, doorAt, doorIs, gridOf, inReach, OPEN, reach, sees, SHUT, sides, sound, steps, straight, WALL, wayBack, type Grid } from "./floor";
import { friendGoes } from "./friend";
import { holds, layOut, spots, type Layout } from "./plans";
import type { Bag, Beat, Door, Inside, Job, Mate, Other, Pace, Pile, PileOf } from "./types";

export const I = data.numbers;
export const newBag = (): Bag => ({ goods: {}, keys: [], implants: [], papers: [] });

// ------------------------------------------------------------------------------------------ who's there, and what they're like
export const personOf = (w: World, m: Mate): Person => w.people[m.who];
/** Still on their feet, and still on the floor. */
export const up = (i: Inside, m: Mate) => !m.out && !i.lost.includes(m.who);
export const here = (i: Inside) => i.mates.filter((m) => up(i, m));
export const about = (i: Inside) => i.mates.filter((m) => up(i, m) && !m.away);
/** The ones who'll do as you say. */
export const mine = (i: Inside) => about(i).filter((m) => !m.friend);
export const standing = (i: Inside) => i.others.filter((o) => !o.down);
/** Outside altogether: the street, or round the back. It's where you can leave from. */
export const outdoors = (i: Inside, t: number) => !!i.rooms[i.room[t]]?.out;
/** Nothing overhead: outside, or in somebody's yard. The weather gets in here. */
export const underSky = (i: Inside, t: number) => outdoors(i, t) || i.rooms[i.room[t]]?.name === "their yard";
export const weighs = (b: Bag) => sum(GOODS.map((g) => (b.goods[g] ?? 0) * N.heavy[g])) + b.keys.length * 0.2 + b.implants.length * 0.6;
export const mostOf = (w: World, m: Mate) => (N.carry + stat(w, personOf(w, m), "strength") * N.carryStrength) * I.bag;
export const laden = (w: World, m: Mate) => weighs(m.bag) > mostOf(w, m) * I.laden;
/** Light on their feet: 3 is a clatter, 9 a cat. */
export const lightness = (w: World, p: Person) => stat(w, p, "speed") * 0.35 + stat(w, p, "senses") * 0.35 + skill(w, p, "scouting") * 0.5;
/** How many tiles a turn. */
export function speedOf(w: World, m: Mate, pace: Pace): number {
  const p = personOf(w, m), v = stat(w, p, "speed");
  let n = I.tiles[pace] + (pace === "run" ? Number(v >= 8) - Number(v <= 3) : 0);
  if (laden(w, m)) n = Math.max(1, Math.ceil(n / 2));
  if (p.hurt > 62 || p.wounds.some((x) => x.what === "leg")) n = Math.max(1, n - 1);
  return n;
}
/** How far somebody's feet are heard, in tiles. */
export function treadOf(w: World, m: Mate, pace: Pace): number {
  const q = lightness(w, personOf(w, m));
  return Math.max(0, pace === "creep" ? (q >= 6.4 ? 0 : I.heard.creep) : pace === "walk" ? I.heard.walk + 1 - Math.floor((q - 2.4) / 2) : I.heard.run + 1 - Math.floor((q - 2.4) / 2.6)) + (laden(w, m) ? I.ladenHeard : 0);
}

// ------------------------------------------------------------------------------------------ what can be seen
const lit = (i: Inside, t: number) => !i.dark && !!i.rooms[i.room[t]]?.lit;
/** What anybody of yours can see from where they are now: 1 for each tile. */
export function sight(i: Inside): Uint8Array {
  const g = gridOf(i), out = new Uint8Array(i.w * i.h), eyes = about(i).map((m) => m.at), sharp = new Set(about(i).filter((m) => m.job?.do === "watch").map((m) => m.at));
  for (let t = 0; t < out.length; t++) {
    if (i.room[t] < 0) continue;
    for (const a of eyes) {
      const d = straight(i.w, a, t);
      // a camp's wall is one you can get your eyes over
      if ((d <= (lit(i, t) ? I.far : (i.dark ? I.lamp : I.dayDark) + (sharp.has(a) ? I.watchSees : 0)) && sees(g, a, t)) || (i.camp && d < I.guards.over && i.rooms[i.room[t]].name === "their yard" && outdoors(i, a) && i.rooms[i.room[a]].name !== "their yard")) {
        out[t] = 1;
        break;
      }
    }
  }
  return out;
}
export const tilesOf = (i: Inside, s: Inside["things"][number]) => Array.from({ length: s.w * s.h }, (_, k) => (s.y + Math.floor(k / s.w)) * i.w + s.x + (k % s.w));
/** The shelf or whatever it is that stands on a tile, if it's the sort that things are kept in. */
export const shelfAt = (i: Inside, at: number) => i.things.findIndex((s) => holds(s.what) && tilesOf(i, s).includes(at));
/** What there is to be had where you've touched: on that very tile, or anywhere along the same shelf. */
export const hasOn = (i: Inside, at: number): Pile | undefined => {
  const k = shelfAt(i, at);
  return i.piles.filter((p) => p.much > 0 && i.seen[p.at] && (p.at === at || (k >= 0 && p.on === k))).sort((a, b) => steps(i.w, a.at, at) - steps(i.w, b.at, at))[0];
};
/** Anybody new come into sight? */
export function look(i: Inside, quiet = false) {
  const now = sight(i);
  // some eyes don't need the wall to be out of the way
  for (const m of about(i)) if (m.warm) for (const o of standing(i)) if (!now[o.at] && o.kind !== "folk" && !o.iron && straight(i.w, m.at, o.at) <= m.warm) {
    o.felt = i.turn;
    if (o.seen) continue;
    o.seen = true;
    if (!quiet) i.beats.push({ is: "warm", at: o.at, id: o.id, who: m.who });
  }
  for (let t = 0; t < now.length; t++) if (now[t]) i.seen[t] = 1;
  // stood at one end of a shelf, you can see along it
  const g = gridOf(i), us = about(i);
  for (const s of i.things) if (s.w * s.h > 1 && holds(s.what)) {
    const l = tilesOf(i, s);
    if (l.some((t) => !i.seen[t]) && l.some((t) => us.some((m) => inReach(g, m.at, t)))) for (const t of l) i.seen[t] = 1;
  }
  for (const o of standing(i)) if (now[o.at] && !o.seen) {
    o.seen = true;
    if (!quiet && o.kind !== "folk") i.beats.push({ is: "seen", at: o.at, id: o.id });
  }
  // and an ear to any shut door they're stood right up against: footsteps, the other side of it
  for (const m of about(i)) for (const d of i.doors) {
    if ((d.a !== m.at && d.b !== m.at) || doorIs(d) || d.kind === "gap") continue;
    const past = d.a === m.at ? d.b : d.a;
    for (const o of standing(i)) if (!o.seen && (o.kind === "guard" ? o.is > 0 : o.is === 2) && i.room[o.at] === i.room[past] && straight(i.w, o.at, past) <= I.ear) {
      o.seen = true;
      if (!quiet) i.beats.push({ is: "heard", at: o.at, id: o.id, who: m.who });
    }
  }
}

// ------------------------------------------------------------------------------------------ noise
const say = (i: Inside, b: Beat) => i.beats.push(b);
let marking: Set<number> | null = null;
/** A noise: whatever hears it stirs, or wakes, or comes to see. */
export function noise(i: Inside, at: number, r: number, theirs = false) {
  if (r <= 0) return;
  const far = sound(gridOf(i), at, r + 0.01);
  say(i, { is: "noise", at, r });
  if (marking && r > 1) for (let t = 0; t < far.length; t++) if (far[t] <= r) marking.add(t);
  if (!theirs) i.noise = Math.max(i.noise, Math.min(100, Math.round(r * 5.2)));
  for (const o of standing(i)) hear(i, o, far[o.at], r, at);
  // and in the rest of the building
  if (r >= 6 && i.more > 0 && i.stairs !== null && far[i.stairs] <= r) {
    const n = Math.min(i.more, Math.ceil((r - far[i.stairs]) / 3));
    i.more -= n;
    i.coming += n;
  }
}
function hear(i: Inside, o: Other, far: number, r: number, at: number) {
  if (o.kind === "folk") return;
  const guard = o.kind === "guard", d = far * (o.kind === "hears" ? 0.6 : guard ? I.guards.hears : o.fails && o.is < 2 ? I.failsHears : 1);
  if (!(d <= r + 0.001)) return;
  if (o.is === 3) {
    if (!o.prey) o.goal = at;
    return;
  }
  const was = o.is, close = d <= r * I.wakeWithin;
  o.is = guard ? 2 : was === 0 && !close ? 1 : 2;
  o.calm = o.is === 1 ? I.stirFor : I.awakeFor;
  o.goal = at;
  if (o.is === 1 && was === 0) say(i, { is: "stirs", at: o.at, id: o.id });
  if (o.is === 2 && was < 2) {
    if (!guard) i.woke++;
    say(i, { is: "woke", at: o.at, id: o.id });
  }
}

// ------------------------------------------------------------------------------------------ getting about
const taken = (i: Inside, t: number) => standing(i).some((o) => o.at === t) || about(i).some((m) => m.at === t);
/** The way for one of yours: round anything asleep if there's a way round, and through doors that aren't locked. */
export function wayTo(i: Inside, from: number, to: number, o: { beside?: boolean; blind?: boolean } = {}): number[] | null {
  const g = gridOf(i), known = standing(i).filter((q) => q.seen || o.blind), stood = new Set(known.map((q) => q.at)), near = new Map<number, number>();
  for (const q of known) if (q.is < 3 && q.kind !== "folk") for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    const X = (q.at % i.w) + x, Y = ((q.at / i.w) | 0) + y, d = Math.max(Math.abs(x), Math.abs(y));
    if (X >= 0 && Y >= 0 && X < i.w && Y < i.h) near.set(Y * i.w + X, Math.max(near.get(Y * i.w + X) ?? 0, d <= 1 ? 9 : 2));
  }
  const cost = (a: number, b: number, what: number) => {
    if (what !== OPEN) {
      const d = what === SHUT ? doorAt(i, a, b) : undefined;
      if (!d || locked(i, d, a)) return Infinity;
    }
    if (g.solid[b] || (stood.has(b) && b !== to)) return Infinity;
    if (outdoors(i, b) && !outdoors(i, a) && b !== to && !outdoors(i, to)) return Infinity;
    return 1 + (what === SHUT ? 1.5 : 0) + (near.get(b) ?? 0) + (g.glass[b] ? 3 : 0) + (i.seen[b] ? 0 : 0.4);
  };
  const { far, via } = reach(g, [from], cost);
  if (!o.beside) return far[to] < Infinity ? wayBack(via, from, to) : null;
  if (inReach(g, from, to)) return [];
  let best = -1;
  for (const s of sides(g, to)) if (between(g, s, to) === OPEN && far[s] < Infinity && !(stood.has(s)) && (best < 0 || far[s] < far[best])) best = s;
  return best < 0 ? null : wayBack(via, from, best);
}
/** Locked, to somebody standing at `from`. A door to the outside opens easily enough from indoors. */
export const locked = (i: Inside, d: Door, from: number) => !doorIs(d) && d.lock > 0 && (d.lock >= 90 || outdoors(i, from) || !(outdoors(i, d.a) || outdoors(i, d.b)));
/** Places for everybody to end up, near where they were sent. */
export function spread(i: Inside, who: readonly Mate[], to: number): Map<string, number> {
  const g = gridOf(i), others = new Set([...standing(i).filter((o) => o.seen).map((o) => o.at), ...about(i).filter((m) => !who.includes(m)).map((m) => m.at)]), out = new Map<string, number>();
  const { far } = reach(g, [to], (a, b, what) => (what !== OPEN || g.solid[b] || (outdoors(i, a) !== outdoors(i, b)) ? Infinity : 1), 9);
  // near it, and in the same room if there's space: nobody's left standing in the doorway
  const from = [...far].map((n, t) => n + (g.glass[t] ? 2 : 0) + (i.room[t] !== i.room[to] ? 3 : 0));
  const free = [...far.keys()].filter((t) => far[t] < Infinity && !others.has(t) && !g.solid[t]).sort((a, b) => from[a] - from[b] || a - b), left = who.slice();
  // the first goes to the very spot; the rest to whatever's nearest them round it
  for (const t of free) {
    if (!left.length) break;
    left.sort((a, b) => steps(i.w, a.at, t) - steps(i.w, b.at, t));
    const m = out.size ? left[0] : (left.find((q) => q === who[0]) ?? left[0]);
    out.set(m.who, t);
    left.splice(left.indexOf(m), 1);
  }
  return out;
}
function openDoor(i: Inside, d: Door, r: number, at: number) {
  d.open = true;
  say(i, { is: "opened", at: d.a, to: d.b });
  noise(i, at, r);
}
/** Creeping about on somebody else's ground, the last one through a door they keep locked pulls it to behind them. */
function pullTo(i: Inside, m: Mate, came: number) {
  let from = came;
  for (const to of m.trail) {
    const d = doorAt(i, from, to), a = from;
    from = to;
    if (!d?.kept || !d.open || d.gone || about(i).some((q) => q !== m && [q.at, ...q.way].some((t, k, l) => k > 0 && [d.a, d.b].includes(t) && [d.a, d.b].includes(l[k - 1])))) continue;
    d.open = false;
    say(i, { is: "shuts", at: d.a, to: d.b, who: m.who });
    noise(i, a, I.shutHeard);
  }
}
/** Along their way, as far as they'll get this turn. They squeeze past each other, but never stop two to a tile. */
function walk(w: World, i: Inside, m: Mate) {
  const g = gridOf(i), full = (t: number) => about(i).some((q) => q !== m && q.at === t);
  let n = speedOf(w, m, m.pace), land = m.at, on = m.at, done = 0, k = 0, more = 0, opened = false;
  while (k < m.way.length && (n > 0 || (on !== land && n > -3))) {
    const to = m.way[k], what = between(g, on, to);
    if (what === SHUT) {
      if (on !== land || done) break; // up to the door first, and then the door
      const d = doorAt(i, on, to)!;
      if (locked(i, d, on)) {
        say(i, { is: "locked", at: d.a, to: d.b, who: m.who });
        m.way = [];
      } else openDoor(i, d, I.openHeard[m.pace], on);
      opened = true;
      break; // opening it is the rest of their turn
    }
    if (what !== OPEN || g.solid[to] || standing(i).some((o) => o.at === to)) {
      say(i, { is: "stuck", at: to, who: m.who });
      m.way = m.way.slice(0, k);
      break;
    }
    on = to;
    k++;
    n--;
    if (full(to)) continue;
    land = to;
    done = k;
    if (g.glass[to]) more = I.glass;
  }
  if (on !== land && !opened) {
    // somebody with nothing to do is standing just there: they shuffle back a step and let them in
    const q = about(i).find((z) => z !== m && z.at === on && !z.way.length && !z.job), last = k > 1 ? m.way[k - 2] : m.at;
    if (q) {
      q.at = full(last) ? m.at : last;
      q.trail.push(q.at);
      land = on;
      done = k;
    }
  }
  if (land !== m.at) {
    m.left = land % i.w < m.at % i.w || (land % i.w === m.at % i.w && m.left);
    const came = m.at;
    m.at = land;
    m.trail.push(...m.way.slice(0, done));
    m.way = m.way.slice(done);
    if (m.pace === "creep") pullTo(i, m, came);
    const r = treadOf(w, m, m.pace) + more;
    m.loud = r > 1;
    noise(i, land, m.machine && !i.camp ? 0 : r); // they none of them stir for one of those
  } else if (!opened) m.way = []; // everywhere they could stand is taken: here will do
}

// ------------------------------------------------------------------------------------------ what they do with their hands
/** How many turns to work a lock, or null if it's beyond them. */
export function pickTurns(w: World, p: Person, d: Door): number | null {
  if (d.lock >= 90) return null;
  const n = Math.round(d.lock * 1.15 + 2.4 - able(w, p, "hands", "lockwork") * 0.72);
  return n > 8 ? null : Math.max(1, n);
}
/** And how many to put it in with a shoulder. */
export function kickTurns(w: World, p: Person, d: Door): number | null {
  const s = stat(w, p, "strength");
  if (d.kind === "vault" || d.kind === "bars" || d.lock >= 90) return null;
  const hard = (d.kind === "steel" ? 7 : d.kind === "gate" ? 5 : d.kind === "glass" ? 0 : 3) + d.lock * 0.4;
  return hard > s + 3 ? null : Math.max(1, Math.round((hard - s) / 2) + 2);
}
/** And how many to drill it out, if anybody knows how: every one of them heard three streets off. */
export function drillTurns(w: World, p: Person, d: Door): number | null {
  const s = Math.max(skill(w, p, "machines"), skill(w, p, "building"));
  if (s < 2 || d.lock >= 90 || (d.kind !== "vault" && d.kind !== "steel")) return null;
  return Math.max(3, Math.round(I.drill + d.lock * 0.5 - s * 0.6));
}
export const fillEach = (w: World, m: Mate, how: "fill" | "grab") => (how === "grab" ? I.grab : I.fill) + skill(w, personOf(w, m), "scavenging") * I.fillEach;
export const roomIn = (w: World, m: Mate) => Math.max(0, mostOf(w, m) - weighs(m.bag));
/** How many turns to get what's there into a bag, and how much would go in. */
export function filling(w: World, m: Mate, p: Pile, how: "fill" | "grab"): { turns: number; much: number } {
  if (p.of === "key" || p.of === "implant" || p.of === "paper") return { turns: 1, much: 1 };
  const much = Math.min(p.much, Math.floor(roomIn(w, m) / N.heavy[p.of] + 0.001));
  return { turns: Math.max(1, Math.ceil((much * N.heavy[p.of]) / fillEach(w, m, how) - 0.05)), much };
}
/** Something awake that hasn't noticed them, close enough to hit: only if they're looking out for it. */
const comes = (i: Inside, g: Grid, m: Mate) => (m.job?.do === "watch" && !m.machine ? standing(i).find((o) => o.is === 2 && o.kind !== "guard" && o.kind !== "folk" && beside(g, m.at, o.at)) : undefined);
/** One quiet blow would do for it: fast asleep, or stood there with their back turned. */
export const unaware = (o: Other) => o.is === 0 || (o.kind === "guard" && o.is < 2);
export const strikeOdds = (w: World, p: Person, o: Other) =>
  unaware(o)
    ? clamp(I.asleep + able(w, p, "strength", "fighting") * I.asleepEach + skill(w, p, "scouting") * 0.01 - (o.kind === "big" ? 0.16 : 0) - (o.kind === "guard" ? 0.18 : 0), 0.3, 0.97)
    : clamp(I.hit + able(w, p, "strength", "fighting") * I.hitEach + (o.is === 1 ? 0.12 : 0) - (o.kind === "quick" ? 0.08 : 0) - (p.hurt > 60 ? 0.1 : 0) - (o.kind === "guard" ? 0.06 : 0), 0.2, 0.93);
export const shotOdds = (w: World, p: Person, i: Inside, from: number, o: Other) => clamp(I.shot + able(w, p, "senses", "shooting") * I.shotEach - Math.max(0, straight(i.w, from, o.at) - 3) * 0.035, 0.12, 0.96);

function fell(w: World, i: Inside, o: Other, m: Mate) {
  o.down = true;
  o.prey = null;
  if (o.kind !== "guard") i.killed++;
  say(i, { is: "down", at: o.at, id: o.id, who: m.who });
  if (o.kind === "hears") for (const q of standing(i)) if (q.is >= 2) {
    // the others were going by that one's ears
    q.is = 2;
    q.prey = null;
    q.goal = null;
    q.calm = Math.min(q.calm, 2);
  }
}
/** One blow at one of them. */
function strike(w: World, i: Inside, m: Mate, o: Other) {
  const r = dice(w), p = personOf(w, m), quiet = unaware(o), hit = r.chance(clamp(strikeOdds(w, p, o) + (m.job?.do === "watch" ? I.watchHits : 0), 0, 0.98));
  learn(p, "fighting", 0.05);
  m.left = o.at % i.w < m.at % i.w || (o.at % i.w === m.at % i.w && m.left);
  say(i, { is: "blow", at: m.at, to: o.at, who: m.who, id: o.id });
  if (hit) {
    o.hp -= quiet ? 3 : 1;
    if (o.hp <= 0) fell(w, i, o, m);
  } else say(i, { is: "missed", at: o.at, who: m.who, id: o.id });
  noise(i, m.at, quiet && hit ? I.strikeHeard : I.fightHeard);
  if (!o.down) rouse(i, o, m);
}
/** That one knows exactly where they are now. */
function rouse(i: Inside, o: Other, m: Mate) {
  if (o.is < 2 && o.kind !== "guard") i.woke++;
  if (o.is < 3) say(i, { is: o.kind === "guard" ? "spotted" : "after", at: o.at, id: o.id, who: m.who });
  o.is = 3;
  o.prey = m.who;
  o.calm = I.awakeFor;
  if (o.kind === "guard" && !i.spotted.includes(m.who)) i.spotted.push(m.who);
}
function shoot(w: World, i: Inside, m: Mate, o: Other) {
  const r = dice(w), p = personOf(w, m), s = w.home.stores;
  if (s.rounds < 1) return;
  const used = Math.min(2, s.rounds);
  s.rounds -= used;
  i.rounds += used;
  learn(p, "shooting", 0.05);
  m.left = o.at % i.w < m.at % i.w || (o.at % i.w === m.at % i.w && m.left);
  say(i, { is: "shot", at: m.at, to: o.at, who: m.who, id: o.id });
  if (r.chance(shotOdds(w, p, i, m.at, o))) {
    o.hp -= 2;
    if (o.hp <= 0) fell(w, i, o, m);
  } else say(i, { is: "missed", at: o.at, who: m.who, id: o.id });
  noise(i, m.at, I.shotHeard);
  if (!o.down && o.is < 3 && o.is > 0) rouse(i, o, m);
}
export function dropAll(i: Inside, m: Mate) {
  const g = gridOf(i), spare = [m.at, ...sides(g, m.at).filter((s) => between(g, m.at, s) === OPEN && !g.solid[s])];
  let k = 0;
  const down = (of: PileOf, much: number, more: Partial<Pile> = {}) => i.piles.push({ on: -1, at: spare[k++ % spare.length], of, much, was: much, ...more });
  for (const g2 of GOODS) if (m.bag.goods[g2]) {
    const same = i.piles.find((p) => p.on === -1 && p.at === m.at && p.of === g2);
    if (same) same.much = same.was = same.much + m.bag.goods[g2]!;
    else down(g2, m.bag.goods[g2]!);
  }
  for (const key of m.bag.keys) down("key", 1, { key });
  for (const implant of m.bag.implants) down("implant", 1, { implant });
  m.bag = { ...newBag(), papers: m.bag.papers };
  i.dropped = true;
}
/** Not where they need to be, because somebody else is: round to the next spot that'll do, if there is one. Once, and then they say so. */
function shiftTo(i: Inside, m: Mate, spots: readonly number[]) {
  const way = m.job!.again ? undefined : spots.filter((t) => !taken(i, t)).map((t) => wayTo(i, m.at, t)).filter((x): x is number[] => !!x?.length).sort((a, b) => a.length - b.length)[0];
  if (way) {
    m.way = way;
    m.job!.again = true;
    return;
  }
  say(i, { is: "stuck", at: m.at, who: m.who, of: "room" });
  m.job = null;
}
function work(w: World, i: Inside, m: Mate) {
  const j = m.job!, p = personOf(w, m), g = gridOf(i), done = () => (m.job = null), round = (at: number) => [at, ...sides(g, at)].filter((t) => !g.solid[t] && (t === at || between(g, at, t) === OPEN));
  switch (j.do) {
    case "fill":
    case "grab": {
      const pile = i.piles[j.on];
      if (!pile || pile.much <= 0) return void done();
      if (!inReach(g, m.at, pile.at)) return shiftTo(i, m, round(pile.at));
      m.left = pile.at % i.w < m.at % i.w || (pile.at % i.w === m.at % i.w && m.left);
      noise(i, m.at, j.do === "grab" ? I.grabHeard : I.fillHeard);
      m.loud = j.do === "grab";
      learn(p, "scavenging", 0.03);
      if (pile.key || pile.implant || pile.paper) {
        if (pile.key) m.bag.keys.push(pile.key);
        if (pile.implant) m.bag.implants.push(pile.implant);
        if (pile.paper) m.bag.papers.push(pile.paper);
        pile.much = 0;
        say(i, { is: "got", who: m.who, at: pile.at, of: pile.of, n: 1 });
        return void done();
      }
      const of = pile.of as Good, each = N.heavy[of], n = Math.min(pile.much, Math.max(1, Math.round(fillEach(w, m, j.do) / each)), Math.floor(roomIn(w, m) / each + 0.001));
      pile.much -= n;
      m.bag.goods[of] = (m.bag.goods[of] ?? 0) + n;
      if (pile.much <= 0) say(i, { is: "got", who: m.who, at: pile.at, of, n: pile.was });
      else if (roomIn(w, m) < each) say(i, { is: "full", who: m.who });
      else return;
      return void done();
    }
    case "open":
    case "shut": {
      const d = i.doors[j.on];
      if (!d || d.gone) return void done();
      if (m.at !== d.a && m.at !== d.b) return shiftTo(i, m, [d.a, d.b]);
      if (j.do === "open" && !locked(i, d, m.at)) openDoor(i, d, I.openHeard.creep, m.at);
      else if (j.do === "shut") {
        d.open = false;
        noise(i, m.at, I.shutHeard);
      }
      return void done();
    }
    case "pick":
    case "kick":
    case "drill": {
      const d = i.doors[j.on];
      if (!d || doorIs(d)) return void done();
      if (m.at !== d.a && m.at !== d.b) return shiftTo(i, m, [d.a, d.b]);
      noise(i, m.at, j.do === "pick" ? I.pickHeard : j.do === "kick" ? I.kickHeard : I.drillHeard);
      m.loud = j.do !== "pick";
      // a lock that's half done stays half done
      if (j.do === "pick" && j.turns > 1) d.lock = Math.max(0.4, d.lock - d.lock / j.turns);
      if (--j.turns > 0) return;
      learn(p, j.do === "pick" ? "lockwork" : "building", 0.25);
      d.lock = 0;
      d.open = true;
      if (j.do !== "pick") d.gone = true;
      say(i, { is: "opened", at: d.a, to: d.b, who: m.who, of: j.do });
      return void done();
    }
    case "strike": {
      const o = i.others.find((q) => q.id === j.on);
      if (!o || o.down) return void done();
      if (!beside(g, m.at, o.at)) return shiftTo(i, m, round(o.at).filter((t) => t !== o.at));
      strike(w, i, m, o);
      if (o.down || o.is < 3) done();
      return;
    }
    case "shoot": {
      const o = i.others.find((q) => q.id === j.on);
      if (o && !o.down && w.home.stores.rounds >= 1) {
        if (sees(g, m.at, o.at)) shoot(w, i, m, o);
        else say(i, { is: "stuck", at: o.at, who: m.who, of: "sight" });
      }
      return void done();
    }
    case "throw":
      if (i.throws > 0) {
        i.throws--;
        say(i, { is: "thrown", at: m.at, to: j.on, who: m.who });
        noise(i, j.on, I.throwHeard);
      }
      return void done();
    case "ring": {
      const t = i.things[j.on];
      noise(i, m.at, 1);
      if (--j.turns > 0 || !t) return;
      i.ringing = { at: t.y * i.w + t.x, left: I.bellFor };
      return void done();
    }
    case "round":
      m.away = I.round;
      m.job = { ...j, do: "round" };
      m.way = [];
      return;
    case "brace": {
      // a shoulder to a door that something's trying to come through, for as long as they're left there
      const d = i.doors[j.on];
      if (!d || doorIs(d)) return void done();
      if (m.at !== d.a && m.at !== d.b) return shiftTo(i, m, [d.a, d.b]);
      d.hold = Math.max(d.hold, Math.min(I.braceMost, d.hold + I.brace + stat(w, p, "strength") * I.braceEach));
      return;
    }
    case "use": {
      const u = i.uses?.[j.on], at = u && (u.who === undefined ? u.tiles : [...u.tiles, i.others.find((o) => o.id === u.who)?.at ?? -1]);
      if (!u?.on) return void done();
      if (!at!.some((t) => inReach(g, m.at, t))) return shiftTo(i, m, at!.filter((t) => t >= 0).flatMap(round));
      const near = at!.slice().sort((a, b) => steps(i.w, a, m.at) - steps(i.w, b, m.at))[0];
      m.left = near % i.w < m.at % i.w || (near % i.w === m.at % i.w && m.left);
      noise(i, m.at, u.r);
      if (--u.turns > 0) return;
      u.on = false;
      say(i, { is: "used", who: m.who, at: near, of: u.id });
      return void done();
    }
    case "drop":
      dropAll(i, m);
      noise(i, m.at, 2);
      return void done();
    case "watch":
      return; // stood where they were put, looking at the way in
    case "bind": {
      // a sleeve, or something better if there's any in the bags
      const q = i.mates[j.on], who = q && w.people[q.who];
      if (!q || !up(i, q) || q.bound) return void done();
      if (q !== m && !inReach(g, m.at, q.at)) return shiftTo(i, m, round(q.at));
      m.left = q.at % i.w < m.at % i.w || (q.at % i.w === m.at % i.w && m.left);
      noise(i, m.at, 1);
      if (--j.turns > 0) return;
      const has = i.mates.find((x) => (x.bag.goods.medicine ?? 0) >= 1 && up(i, x));
      if (has) has.bag.goods.medicine! -= 1;
      who.hurt = Math.max(0, who.hurt - (has ? I.bindGood : I.bind) - skill(w, p, "medicine") * 0.8);
      q.bound = true;
      learn(p, "medicine", 0.15);
      say(i, { is: "bound", who: q.who, at: q.at });
      return void done();
    }
    case "shout":
      noise(i, m.at, I.shoutHeard);
      m.loud = true;
      if (--j.turns > 0) return;
      m.shouts = (m.shouts ?? 0) + 1;
      return void done();
  }
}

// ------------------------------------------------------------------------------------------ and what the others do
/** Which of yours one of them can tell is there: by warmth close to, by the noise they're making further off. */
function noticed(i: Inside, g: Grid, o: Other): Mate | null {
  let best: Mate | null = null, near = Infinity;
  for (const m of about(i)) {
    if (m.machine) continue;
    const d = straight(i.w, o.at, m.at), far = (m.loud ? I.notice.loud : I.notice.still) + (o.is === 3 ? 6 : 0);
    if (d > far || d >= near || !sees(g, o.at, m.at)) continue;
    best = m;
    near = d;
  }
  return best;
}
/** Is there any way for one of them to get to somebody at all? Not through a cell's bars, there isn't. */
export function canGet(i: Inside, o: Other, to: number): boolean {
  const g = gridOf(i);
  return reach(g, [o.at], (a, b, what) => (what === OPEN || (what === SHUT && (doorAt(i, a, b)?.lock ?? 0) < 90) ? (g.solid[b] ? Infinity : 1) : Infinity)).far[to] < Infinity;
}
const FACES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** Whether somebody on guard can see one of yours: ahead of them, near enough, and not down behind something. */
export function guardSees(i: Inside, g: Grid, o: Pick<Other, "at" | "face">, t: number, low = false): boolean {
  const dx = (t % i.w) - (o.at % i.w), dy = ((t / i.w) | 0) - ((o.at / i.w) | 0), d = Math.hypot(dx, dy), [fx, fy] = FACES[o.face];
  // rain, snow and dust hide you, as long as it's falling between you
  const sky = underSky(i, o.at) || underSky(i, t) ? (i.far ?? 1) : 1;
  if (d > (i.dark ? I.guards.seeDark : I.guards.see) * sky || !(d < 1.6 || (dx * fx + dy * fy) / d > 0.5) || !sees(g, o.at, t)) return false;
  return !(low && d > 1.6 && behindCover(i, g, t, -dx, -dy));
}
/** Keeping low, with something between you and whoever's looking from that way. */
function behindCover(i: Inside, g: Grid, t: number, dx: number, dy: number): boolean {
  const x = t % i.w, y = (t / i.w) | 0, sx = Math.sign(dx), sy = Math.sign(dy), there = (a: number, b: number) => a >= 0 && b >= 0 && a < i.w && b < i.h && !!g.solid[b * i.w + a] && between(g, t, a === x || b === y ? b * i.w + a : t) !== WALL;
  if (Math.abs(dx) >= Math.abs(dy) * 1.5) return there(x + sx, y);
  if (Math.abs(dy) >= Math.abs(dx) * 1.5) return there(x, y + sy);
  return there(x + sx, y) || there(x, y + sy);
}
/** Every tile somebody of theirs that you know about would see you creeping over, as they're stood now. */
export function watched(i: Inside): number[] {
  const g = gridOf(i), l = standing(i).filter((o) => o.kind === "guard" && o.is > 0 && o.seen), out: number[] = [];
  if (l.length) for (let t = 0; t < i.w * i.h; t++) if (!g.solid[t] && i.room[t] >= 0 && l.some((o) => guardSees(i, g, o, t, true))) out.push(t);
  return out;
}
const faceTo = (w: number, a: number, b: number) => {
  const dx = (b % w) - (a % w), dy = ((b / w) | 0) - ((a / w) | 0);
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy < 0 ? 0 : 2;
};
interface Hunter { o: Other; got: boolean; held: number }
/** One of them that's after somebody, having its turn, as near as anybody could guess: towards whoever's nearest, and not through a shut door in a hurry. */
function hunt(i: Inside, h: Hunter, all: readonly Hunter[]) {
  const g = gridOf(i), left = about(i).filter((m) => !outdoors(i, m.at));
  if (h.got || !left.length) return;
  if (left.some((m) => beside(g, h.o.at, m.at))) return void (h.got = true);
  if (h.held-- > 0) return;
  const full = new Set(all.filter((q) => q !== h).map((q) => q.o.at)), { far, via } = reach(g, [h.o.at], (a, b, what) => ((what !== OPEN && (what !== SHUT || (doorAt(i, a, b)?.lock ?? 0) >= 90)) || g.solid[b] ? Infinity : (what === SHUT ? 6 : 1) + (full.has(b) ? 4 : 0)));
  const to = left.map((m) => m.at).sort((a, b) => far[a] - far[b])[0];
  if (far[to] === Infinity) return;
  let n = fastOf(h.o);
  for (const next of wayBack(via, h.o.at, to)) {
    if (n-- <= 0 || next === to || full.has(next)) break;
    const d = between(g, h.o.at, next) === SHUT ? doorAt(i, h.o.at, next) : undefined;
    if (d && !d.gone) {
      h.held = Math.ceil(d.hold);
      d.gone = true; // in this copy of the place, by the time they've finished with it
      break;
    }
    h.o.at = next;
  }
}
const fastOf = (o: Other) => (o.kind === "quick" ? I.theirs.quick : o.kind === "big" || o.fails ? I.theirs.big : I.theirs.after);
/** A step or two towards somewhere, round each other. False if they're stood at a shut door, hitting it. */
function shuffle(i: Inside, o: Other, to: number, n: number, opens: boolean): "moved" | "bang" | "stuck" {
  const g = gridOf(i), full = new Set([...standing(i).filter((q) => q !== o).map((q) => q.at), ...about(i).map((m) => m.at)]);
  const { far, via } = reach(g, [o.at], (a, b, what) => {
    if (what !== OPEN && (what !== SHUT || (doorAt(i, a, b)?.lock ?? 0) >= 90)) return Infinity;
    if (g.solid[b] || (outdoors(i, b) && !outdoors(i, a) && !outdoors(i, to))) return Infinity;
    return 1 + (what === SHUT ? 5 : 0) + (full.has(b) && b !== to ? 4 : 0);
  });
  if (far[to] === Infinity) return "stuck";
  let went = false;
  for (const next of wayBack(via, o.at, to)) {
    if (n-- <= 0) break;
    if (between(g, o.at, next) === SHUT) {
      if (went) break;
      const d = doorAt(i, o.at, next)!;
      if (opens && o.kind === "guard" && (d.kept || !d.lock)) {
        // it's their door, and they've a key to it. On their rounds they shut it after them
        if (o.is === 1) {
          if (full.has(next)) break;
          say(i, { is: "through", at: d.a, to: d.b, id: o.id });
          o.face = faceTo(i.w, o.at, next);
          o.at = next;
          o.trail.push(next);
          return "moved";
        }
        d.open = true;
        return "moved";
      }
      if (opens && !d.lock) {
        d.open = true;
        return "moved";
      }
      noise(i, o.at, I.bangHeard, true);
      say(i, { is: "bang", at: d.a, to: d.b, id: o.id });
      if (--d.hold <= 0) {
        d.gone = true;
        say(i, { is: "broke", at: d.a, to: d.b });
      }
      return "bang";
    }
    if (full.has(next)) {
      // one of its own in the way: it shoves past, and that's how whole rooms of them wake
      const q = standing(i).find((z) => z !== o && z.at === next);
      if (went || !q || q.is >= o.is || q.kind === "guard") break;
      q.at = o.at;
      q.trail.push(q.at);
      if (q.is < 2) {
        q.is = (q.is + 1) as 1 | 2;
        q.calm = q.is === 1 ? I.stirFor : I.awakeFor;
        if (q.is === 2) i.woke++;
        say(i, { is: q.is === 1 ? "stirs" : "woke", at: q.at, id: q.id });
      }
    }
    o.left = next % i.w < o.at % i.w || (next % i.w === o.at % i.w && o.left);
    o.face = faceTo(i.w, o.at, next);
    o.at = next;
    o.trail.push(next);
    went = true;
  }
  return went ? "moved" : "stuck";
}
function hurtBy(w: World, i: Inside, o: Other, m: Mate) {
  const r = dice(w), p = personOf(w, m), gets = (I.gets - stat(w, p, "speed") * 0.012 - stat(w, p, "toughness") * 0.007 - skill(w, p, "fighting") * 0.009 + (laden(w, m) ? 0.05 : 0)) * [0.8, 1, 1.25][w.hard] * (o.kind === "big" ? I.bigGets : 1);
  say(i, { is: "blow", at: o.at, to: m.at, id: o.id });
  if (!r.chance(clamp(gets, 0.04, 0.6))) return;
  if (i.gentle) {
    // the first day: knocked about, and no worse than that
    p.hurt = Math.min(58, p.hurt + 6 + r.next() * 8);
    i.hurt.push({ who: m.who, what: "cut" });
    if (m.job && m.job.do !== "strike") m.job = null;
    say(i, { is: "hurt", who: m.who, at: m.at, of: "cut" });
    return;
  }
  if (o.kind !== "guard" && r.chance(I.bites)) {
    const metal = p.implants.some((x) => x.kind === "arm" || x.kind === "legs") && r.chance(0.4);
    if (metal || (p.bite && !p.bite.gone)) return;
    bite(w, p);
    i.bitten.push(m.who);
    m.job = null;
    m.way = [];
    say(i, { is: "bitten", who: m.who, at: m.at });
    return;
  }
  const heavy = p.hurt > 40 && r.chance(0.4), what = heavy ? r.pick(["ribs", "head", "limp", "hand"]) : r.weighted(["cut", "ankle", "ribs", "head"], [5, 3, 2.5, 1.6]);
  i.hurt.push({ who: m.who, what });
  if (wound(w, p, what, o.kind === "big" || o.kind === "guard" ? 1.2 : 1)) {
    if (hasMark(p, "cockroach") && r.chance(0.6)) p.hurt = 82;
    else {
      dropAll(i, m);
      i.lost.push(m.who);
      say(i, { is: "lost", who: m.who, at: m.at });
      for (const q of here(i)) strainOn(personOf(w, q), 14);
      return;
    }
  }
  if (m.job && m.job.do !== "strike") m.job = null;
  say(i, { is: "hurt", who: m.who, at: m.at, of: what });
}
/** Somebody going about their morning: to one end of where they're going, a look in a window, and back. */
function folkGoes(i: Inside, o: Other) {
  if (o.stopped || !o.round.length || --o.calm > 0) return;
  const to = o.round[o.leg % o.round.length];
  if (o.at !== to && shuffle(i, o, to, 1, true) !== "stuck") return;
  o.leg++;
  o.calm = 2 + ((o.id * 7 + o.leg * 3) % 6);
}
function theyGo(w: World, i: Inside, o: Other) {
  const g = gridOf(i), r = dice(w);
  if (o.kind === "folk") return folkGoes(i, o);
  if (o.kind === "guard") return guardGoes(w, i, o);
  if (o.is < 2) {
    // asleep, but they feel anybody warm who stays close
    let warm = 0, by: Mate | null = null;
    for (const m of about(i)) {
      const d = straight(i.w, o.at, m.at);
      if (m.machine || d > I.warmth || !sees(g, o.at, m.at)) continue;
      warm += (d < 1.6 ? 2 : 1) * (cools(personOf(w, m)) ? 0.2 : 1);
      by ??= m;
    }
    if (by && r.chance(1 - (1 - I.warm) ** warm)) {
      o.is = (o.is + 1) as 1 | 2;
      o.calm = o.is === 1 ? I.stirFor : I.awakeFor;
      o.goal = by.at;
      if (o.is === 2) i.woke++;
      say(i, { is: o.is === 1 ? "stirs" : "woke", at: o.at, id: o.id });
    } else if (o.is === 1 && --o.calm <= 0) o.is = 0;
    return;
  }
  const near = i.turn < (i.blind ?? 0) ? null : noticed(i, g, o), prey = near && canGet(i, o, near.at) ? near : null;
  if (near && !prey) {
    // behind bars: up against them, with its arms through
    o.is = 2;
    o.prey = null;
    o.calm = I.awakeFor;
    o.left = near.at % i.w < o.at % i.w;
    const [next] = sides(g, o.at).filter((s) => between(g, o.at, s) === OPEN && !g.solid[s] && !taken(i, s) && straight(i.w, s, near.at) < straight(i.w, o.at, near.at));
    if (next !== undefined) {
      o.at = next;
      o.trail.push(next);
    }
    return;
  }
  if (o.is === 2) {
    if (prey) {
      o.is = 3;
      o.prey = prey.who;
      o.calm = I.awakeFor;
      say(i, { is: "after", at: o.at, id: o.id, who: prey.who });
      noise(i, o.at, o.kind === "hears" ? I.callHears : I.callHeard, true);
      return;
    }
    if (o.goal !== null && o.goal !== o.at && shuffle(i, o, o.goal, I.theirs.awake, false) !== "stuck") return;
    o.goal = null;
    if (--o.calm <= 0) {
      o.is = 1;
      o.calm = I.stirFor;
    } else if (r.chance(0.3)) {
      const next = sides(g, o.at).filter((s) => between(g, o.at, s) === OPEN && !g.solid[s] && !taken(i, s) && !outdoors(i, s));
      if (next.length) {
        const s = r.pick(next);
        o.left = s % i.w < o.at % i.w || (s % i.w === o.at % i.w && o.left);
        o.at = s;
        o.trail.push(s);
      }
    }
    return;
  }
  // after somebody: whoever's nearest that it can still tell is there
  const m = prey ?? about(i).find((q) => q.who === o.prey) ?? null;
  if (!m) {
    o.is = 2;
    o.prey = null;
    o.calm = I.awakeFor;
    return;
  }
  o.prey = m.who;
  if (prey) {
    o.calm = I.awakeFor;
    o.goal = m.at;
  } else if (--o.calm <= 0) {
    o.is = 2;
    o.prey = null;
    o.calm = 3;
    return;
  }
  if (beside(g, o.at, m.at)) {
    o.left = m.at % i.w < o.at % i.w || (m.at % i.w === o.at % i.w && o.left);
    return hurtBy(w, i, o, m);
  }
  shuffle(i, o, prey ? m.at : (o.goal ?? m.at), fastOf(o), false);
}
/** Where somebody on their round will be over the next few turns, if nothing puts them off it. */
export function roundAhead(i: Inside, o: Other, n: number): { at: number; face: number }[] {
  const out: { at: number; face: number }[] = [], g = gridOf(i);
  if (o.is !== 1 || !o.round.length) return out;
  let { at, face, leg, calm } = o, way: number[] = [];
  for (let k = 0; k < n; k++) {
    const to = o.round[leg % o.round.length];
    if (at !== to) {
      if (!way.length) {
        const { far, via } = reach(g, [at], (a, b, what) => ((what !== OPEN && (what !== SHUT || (doorAt(i, a, b)?.lock ?? 0) >= 90)) || g.solid[b] || (outdoors(i, b) && !outdoors(i, a) && !outdoors(i, to)) ? Infinity : what === SHUT ? 6 : 1));
        if (far[to] === Infinity) return out;
        way = wayBack(via, at, to);
      }
      const next = way.shift()!;
      face = faceTo(i.w, at, next);
      at = next;
      calm = I.guards.stands;
    } else if (--calm <= 0) {
      leg++;
      face = faceTo(i.w, at, o.round[leg % o.round.length]);
    }
    out.push({ at, face });
  }
  return out;
}
function guardGoes(w: World, i: Inside, o: Other) {
  const g = gridOf(i), r = dice(w), seen = about(i).filter((m) => guardSees(i, g, o, m.at, m.pace === "creep" && !m.loud)).sort((a, b) => straight(i.w, o.at, a.at) - straight(i.w, o.at, b.at))[0];
  if (o.is === 0) return; // asleep in their bunk
  if (seen) {
    if (o.is < 2 && straight(i.w, o.at, seen.at) > (i.dark ? 1.6 : 2.3)) {
      // a shape in the corner of their eye. They turn and look, and then they're sure
      o.is = 2;
      o.goal = seen.at;
      o.calm = I.awakeFor;
      o.face = faceTo(i.w, o.at, seen.at);
      say(i, { is: "wary", at: o.at, id: o.id });
      return;
    }
    if (o.is < 3) {
      rouse(i, o, seen);
      noise(i, o.at, I.guards.shout, true);
      return;
    }
    o.prey = seen.who;
    o.goal = seen.at;
    o.calm = I.awakeFor;
    o.face = faceTo(i.w, o.at, seen.at);
    const d = straight(i.w, o.at, seen.at);
    if (beside(g, o.at, seen.at) || (d < 6 && r.chance(0.4))) return hurtBy(w, i, o, seen);
    shuffle(i, o, seen.at, 2, true);
    return;
  }
  if (o.is === 3 || o.is === 2) {
    if (o.goal !== null && o.goal !== o.at && shuffle(i, o, o.goal, o.is === 3 ? 3 : 2, true) !== "stuck") return;
    if (o.ajar !== undefined) {
      const d = i.doors[o.ajar];
      delete o.ajar;
      if (d.open && !d.gone && (o.at === d.a || o.at === d.b) && ![...about(i), ...standing(i)].some((q) => q !== o && (q.at === d.a || q.at === d.b))) {
        d.open = false;
        say(i, { is: "shuts", at: d.a, to: d.b, id: o.id });
      }
    }
    o.goal = null;
    o.face = r.int(0, 3);
    if (--o.calm <= 0) {
      o.is = 1;
      o.prey = null;
    }
    return;
  }
  // a door that's kept locked, stood open: they go and see
  const ajar = i.doors.findIndex((d) => d.kept && d.open && !d.gone && (guardSees(i, g, o, d.a) || guardSees(i, g, o, d.b)));
  if (ajar >= 0) {
    const d = i.doors[ajar], { far } = reach(g, [o.at], (a, b, what) => ((what !== OPEN && what !== SHUT) || g.solid[b] || (outdoors(i, b) && !outdoors(i, a)) ? Infinity : 1));
    o.is = 2;
    o.ajar = ajar;
    o.goal = far[d.a] <= far[d.b] ? d.a : d.b;
    o.calm = I.awakeFor;
    o.face = faceTo(i.w, o.at, o.goal);
    say(i, { is: "ajar", at: o.at, id: o.id });
    return;
  }
  // on their round: along it, a look about at each end
  if (!o.round.length) {
    if (r.chance(0.35)) o.face = r.int(0, 3);
    return;
  }
  const to = o.round[o.leg % o.round.length];
  if (o.at !== to) {
    if (shuffle(i, o, to, 1, true) === "stuck") o.leg++;
    o.calm = I.guards.stands;
    return;
  }
  // the same every time, so anybody who watches for a minute can tell what comes next: stand, look back, and off again
  if (--o.calm > 0) return;
  o.leg++;
  o.face = faceTo(i.w, o.at, o.round[o.leg % o.round.length]);
}

// ------------------------------------------------------------------------------------------ a turn
/** Whichever of them is close enough to hit back at, the ones doing the hitting first. */
export const threat = (i: Inside, g: Grid, m: Mate) => standing(i).filter((o) => o.is === 3 && beside(g, m.at, o.at)).sort((a, b) => Number(b.prey === m.who) - Number(a.prey === m.who) || a.hp - b.hp)[0];
/** Everybody has something to do, or nobody's been told anything. */
const STAYS: ReadonlySet<string> = new Set(["brace", "watch"]); // jobs that go on till they're told otherwise
export const busy = (i: Inside) => here(i).some((m) => !m.friend && (m.way.length > 0 || (m.job && !STAYS.has(m.job.do)) || m.away > 0));
export function turn(w: World): Beat[] {
  const i = w.inside!;
  if (i.over) return [];
  i.beats = [];
  i.turn++;
  for (const m of i.mates) {
    m.was = m.at;
    m.trail = [];
    m.loud = false;
  }
  for (const o of i.others) {
    o.was = o.at;
    o.trail = [];
  }
  for (const m of about(i)) if (m.friend) friendGoes(w, i, m);
  if (i.going) for (const m of here(i)) if (!m.friend && !m.way.length && !m.away) leaveBy(i, m);
  // the ones with the least far to go first, so nobody's held up behind them
  for (const m of about(i).slice().sort((a, b) => a.way.length - b.way.length)) {
    if (i.lost.includes(m.who)) continue;
    const near = m.machine ? undefined : (threat(i, gridOf(i), m) ?? comes(i, gridOf(i), m));
    if (m.way.length) {
      walk(w, i, m);
      if (!m.way.length && !m.job) say(i, { is: "there", who: m.who, at: m.at });
      if ((m.friend ? !!m.off || i.going : i.going) && outdoors(i, m.at)) {
        m.out = true;
        say(i, { is: "out", who: m.who, at: m.at });
      }
    } else if (near && (!m.job || ["strike", "fill", "grab", "brace", "watch", "bind"].includes(m.job.do))) strike(w, i, m, near);
    else if (m.job) work(w, i, m);
  }
  for (const m of here(i)) if (m.away > 0 && --m.away === 0) {
    const to = spread(i, [m], m.job?.on ?? m.at).get(m.who);
    if (to !== undefined) m.at = m.was = to;
    m.job = null;
    say(i, { is: "round", who: m.who, at: m.at });
  }
  if (i.ringing) {
    noise(i, i.ringing.at, I.bellHeard);
    if (--i.ringing.left <= 0) i.ringing = null;
  }
  for (const o of standing(i).sort((a, b) => b.is - a.is || a.id - b.id)) if (!o.down) theyGo(w, i, o);
  if (i.coming > 0 && i.stairs !== null && i.turn % 2 === 0 && !taken(i, i.stairs)) {
    i.coming--;
    const o = anOther(w, i, i.stairs, 2, i.camp ? "guard" : undefined);
    o.goal = nearestTo(i, o.at)?.at ?? null;
    say(i, { is: "arrive", at: o.at, id: o.id });
  }
  look(i);
  if (i.held) letGo(w, i);
  // it's over once the last of yours is out of it: anybody else catches them up
  if (!here(i).some((m) => !m.friend)) i.over = true;
  return i.beats;
}
/** One of yours has got to whoever they were keeping. They get up, and they're one of the group. */
function letGo(w: World, i: Inside) {
  const { who, at } = i.held!, g = gridOf(i), m = about(i).find((x) => straight(i.w, x.at, at) < 1.6 && between(g, x.at, at) !== WALL), p = w.people[who], party = w.parties.find((x) => x.id === i.party);
  if (!m || !p || !party) return;
  i.held = null;
  free(p, party);
  i.mates.push({ who, at, was: at, trail: [], left: m.left, way: [], pace: "creep", job: null, bag: newBag(), out: false, away: 0, loud: false });
  say(i, { is: "freed", who, at });
}
const nearestTo = (i: Inside, t: number) => about(i).slice().sort((a, b) => steps(i.w, a.at, t) - steps(i.w, b.at, t))[0];
/** Off to the street by whichever way out's nearer. */
export function leaveBy(i: Inside, m: Mate): boolean {
  if (outdoors(i, m.at)) {
    m.out = true;
    return true;
  }
  let best: number[] | null = null;
  for (const d of i.doors) for (const t of [d.a, d.b]) if (outdoors(i, t)) {
    const way = wayTo(i, m.at, t);
    if (way && (!best || way.length < best.length)) best = way;
  }
  if (best) {
    m.way = best;
    m.job = null;
  }
  return !!best;
}

// ------------------------------------------------------------------------------------------ setting it out
const bySeed = (w: World, id: string) => makeRng(hashSeed(w.seed, `inside:${id}`));
export const layoutOf = (w: World, id: string): Layout => {
  const at = PLACE[id], k = KINDS[at.kind];
  return layOut({ kind: at.kind, floor: k.floor, lock: k.lock }, at.long, at.wide, bySeed(w, id));
};
function anOther(w: World, i: Inside, at: number, is: 0 | 1 | 2 | 3, kind?: Other["kind"]): Other {
  const r = dice(w), bad = clamp(0.05 + w.below.phase * 0.02 + w.hard * 0.02, 0, 0.2), what = kind ?? r.weighted(["", "quick", "big", "hears"] as const, [1 - bad * 2.4, bad, bad * 0.9, bad * 0.5]);
  const o: Other = { id: i.others.length ? Math.max(...i.others.map((q) => q.id)) + 1 : 1, at, was: at, trail: [], is, kind: what, hp: what === "big" ? 3 : what === "guard" ? 2 : 1, calm: is ? I.awakeFor : 0, goal: null, prey: null, round: [], leg: 0, face: 2, left: r.chance(0.5), rags: r.int(0, 4), hair: r.int(0, 4), seen: false, down: false };
  if (what === "" && is === 0 && r.chance(I.fails)) o.fails = true;
  i.others.push(o);
  return o;
}
export { anOther };
/** Good eyes, if they've got a pair: how far off something warm shows through a wall. */
const warmEyes = (p: Person): Pick<Mate, "warm"> => {
  const far = Math.max(0, ...p.implants.filter((x) => x.kind === "eyes").map((x) => I.warmEyes[x.grade]));
  return far ? { warm: far } : {};
};
/** An empty floor to start from, with a group standing at the front of it. */
export function setOut(w: World, l: Layout, g: Party, o: Pick<Inside, "place" | "camp" | "called" | "kind" | "want" | "clear"> & { dark?: boolean }): Inside {
  const i: Inside = {
    party: g.id, place: o.place, camp: o.camp, called: o.called, kind: o.kind, want: o.want, clear: o.clear, dark: o.dark ?? isDark(w.t), far: outIn(w, w.t).sees, w: l.w, h: l.h, room: l.room, rooms: l.rooms, doors: l.doors, things: l.things, glass: l.glass, piles: [],
    mates: [], others: [], more: 0, stairs: l.stairs, coming: 0, round: l.round, turn: 0, seen: Array(l.w * l.h).fill(0), throws: I.throws, noise: 0, woke: 0, killed: 0, hurt: [], bitten: [], lost: [], rounds: 0, spotted: [], dropped: false, going: false, ringing: null, beats: [], over: false,
  };
  // down the side of the place, from the street, you can see there's a lane behind it and a door on to it
  if (i.round) i.room.forEach((r, t) => r === i.room[i.round!.back] && (i.seen[t] = 1));
  const people = partyPeople(w, g), row = Array.from({ length: l.w }, (_, x) => ((l.start / l.w) | 0) * l.w + x).sort((a, b) => Math.abs(a - l.start) - Math.abs(b - l.start) || a - b);
  people.forEach((p, k) => i.mates.push({ who: p.id, at: row[k], was: row[k], trail: [], left: row[k] > l.start, way: [], pace: "creep", job: null, bag: newBag(), out: false, away: 0, loud: false, ...warmEyes(p), ...(g.friend?.who === p.id ? { friend: "with" as const, ...(p.looks.shape === "machine" ? { machine: true } : {}) } : {}) }));
  return i;
}
/** Things put where they'd be kept: most of it deep in the building, a little by the door. */
export function stock(w: World, i: Inside, l: Layout, goods: Partial<Record<Good, number>>, single: { of: PileOf; more: Partial<Pile> }[], from = 0.92, first?: string) {
  const r = dice(w), used = new Set<number>(i.piles.map((p) => p.at)), put = (of: PileOf, much: number, deep: number, more: Partial<Pile> = {}) => {
    const at = spots(l, of, used, of === "key" ? undefined : first), k = at[Math.min(at.length - 1, Math.floor((1 - deep) * at.length + r.next() * 1.5))] ?? floorSpot(i, l, used, r.next());
    used.add(k.at);
    i.piles.push({ on: k.on, at: k.at, of, much, was: much, ...more });
  };
  for (const s of single) put(s.of, 1, s.of === "paper" ? r.next() : from, s.more);
  for (const g of GOODS) {
    const much = Math.floor(goods[g] ?? 0);
    if (much < 1) continue;
    const n = Math.min(much, clamp(Math.round((much * N.heavy[g]) / 5.5), 1, 5)), shares = Array.from({ length: n }, (_, k) => 1.5 - (k / Math.max(1, n)) * 0.9), all = sum(shares);
    let left = much;
    shares.forEach((s, k) => {
      const some = k === n - 1 ? left : Math.min(left, Math.max(1, Math.round((much * s) / all)));
      left -= some;
      if (some > 0) put(g, some, n === 1 ? 0.6 + r.next() * 0.4 : from - (k / n) * 0.85);
    });
  }
}
function floorSpot(i: Inside, l: Layout, used: ReadonlySet<number>, u: number): { at: number; on: number } {
  const g = gridOf(l), { far } = reach(g, [l.start], (_a, b, what) => (what === 1 || g.solid[b] ? Infinity : 1)), free = [...far.keys()].filter((t) => far[t] < Infinity && !outdoors(i, t) && !used.has(t)).sort((a, b) => far[b] - far[a]);
  return { at: free[Math.floor(u * Math.min(free.length - 1, free.length * 0.4))] ?? l.start, on: -1 };
}
/** Asleep on their feet, in huddles of two, three or four: about half of them out on the main floor, where they have to be got
 *  past, and the rest in the dark ends of the place. No two huddles right on top of each other. They stand right over some of
 *  what's worth having, but never more than a third of it: there's always a quiet way to the rest. */
export function nest(w: World, i: Inside, l: Layout, n: number, awake: number) {
  const r = dice(w), g = gridOf(l), { far } = reach(g, [l.start], (_a, b, what) => (what === 1 || g.solid[b] ? Infinity : 1)), atDoor = new Set(l.doors.flatMap((d) => [d.a, d.b])), piles = new Set(i.piles.filter((p) => p.on < 0).map((p) => p.at));
  const free = [...far.keys()].filter((t) => far[t] < Infinity && far[t] > 4 && !outdoors(i, t) && !atDoor.has(t) && !piles.has(t));
  const shade = (t: number) => (i.dark || !l.rooms[l.room[t]].lit ? 3 : 1) * (0.4 + Math.min(1, far[t] / 14));
  const room = new Map<number, number>(), nests: number[] = [];
  for (const t of free) room.set(l.room[t], (room.get(l.room[t]) ?? 0) + 1);
  const main = [...room].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  const stood = new Set<number>(), shelves = i.piles.filter((p) => p.much > 0).map((p) => [p.at, ...sides(g, p.at).filter((t) => between(g, p.at, t) === OPEN)]), guarded = Math.floor(shelves.length / 3);
  const cutOff = (one: number) => {
    const { far: f } = reach(g, [l.start], (_a, b, what) => (what === WALL || g.solid[b] || stood.has(b) || b === one ? Infinity : 1));
    return shelves.filter((s) => !s.some((t) => f[t] < Infinity)).length;
  };
  let by = -1, huddle = 0;
  for (let k = 0; k < n && free.length; k++) {
    if (!huddle) {
      const there = k < Math.ceil(n * I.onFloor) ? free.filter((t) => l.room[t] === main) : free, apart = there.filter((t) => nests.every((q) => l.room[q] !== l.room[t] || steps(l.w, q, t) > 4)), from = apart.length ? apart : there.length ? there : free;
      by = r.weighted(from, from.map(shade));
      nests.push(by);
      huddle = r.int(2, 4);
    }
    huddle--;
    let at = -1;
    const no = new Set<number>();
    while (at < 0 && no.size < 12) {
      const some = free.filter((t) => !no.has(t)), near = some.filter((t) => l.room[t] === l.room[by] && steps(l.w, t, by) <= 2);
      if (!some.length) break;
      const t = near.length ? r.pick(near) : r.weighted(some, some.map(shade));
      if (cutOff(t) <= guarded) at = t;
      else no.add(t);
    }
    if (at < 0) {
      i.more++; // no room for another: that one's upstairs
      continue;
    }
    free.splice(free.indexOf(at), 1);
    stood.add(at);
    const o = anOther(w, i, at, r.chance(awake) ? 2 : 0);
    o.goal = null;
  }
}

/** In through somebody's front door, to see what they've left. */
export function goInside(w: World, g: Party): Inside {
  const id = g.to.id, at = PLACE[id], k = KINDS[at.kind], p = w.places[id], l = layoutOf(w, id), r = dice(w), size = Math.max(60, at.area * Math.min(3, at.floors)), floor = l.w * l.h;
  if (p.open) for (const d of l.doors) if (l.rooms[l.room[d.a]].out || l.rooms[l.room[d.b]].out) d.lock = 0;
  const i = setOut(w, l, g, { place: id, camp: null, called: at.called, kind: k.floor, want: g.why, clear: g.why === "clear" || g.why === "take" });
  const share = clamp((floor * I.share) / size, 0.2, 1), carry = canCarry(w, partyPeople(w, g)), most = carry * 2.4, goods: Partial<Record<Good, number>> = {}, order = [...new Set([g.why, ...GOODS])].filter((q): q is Good => (GOODS as readonly string[]).includes(q));
  let weight = 0;
  for (const good of order) {
    const there = Math.floor(p.left[good] ?? 0), some = Math.min(there, Math.max(Math.min(there, 4), Math.round(there * share)), Math.max(1, Math.floor((most - weight) / N.heavy[good])));
    if (there < 1 || weight > most) continue;
    goods[good] = some;
    weight += some * N.heavy[good];
  }
  // however big the place is and however little of it you see, there's never less to be had by taking them in than by leaving them to it
  for (const good of order) {
    const more = Math.min(Math.floor(p.left[good] ?? 0) - (goods[good] ?? 0), Math.ceil((carry * 1.2 - weight) / N.heavy[good]));
    if (more < 1) continue;
    goods[good] = (goods[good] ?? 0) + more;
    weight += more * N.heavy[good];
  }
  stock(w, i, l, goods, [...p.keys.map((key) => ({ of: "key" as const, more: { key } })), ...p.implants.slice(0, 3).map((implant) => ({ of: "implant" as const, more: { implant } })), ...p.paper.map((paper) => ({ of: "paper" as const, more: { paper } }))]);
  // as many of them as there's room to get round; the rest are in the parts of the building you're not in
  const inHere = Math.min(p.asleep, Math.max(Math.min(p.asleep, 3), Math.round(p.asleep * clamp((floor * I.nest) / size, 0.2, 1))), Math.round(floor * I.nestMost + p.asleep * 0.04));
  i.more = p.asleep - inHere;
  nest(w, i, l, inHere, i.dark ? I.awakeAtNight : 0.03);
  if (i.more > 0 && i.stairs === null) i.stairs = endOf(l);
  if (at.kind === "police") for (const o of i.others) if (r.chance(0.6)) toCell(i, l, o, r.next());
  // somebody had a proper look round before
  if (w.flags[`scouted:${id}`]) for (let t = 0; t < floor; t++) i.seen[t] = 1;
  if (!i.dark) throughTheWindows(i);
  look(i, true);
  w.inside = i;
  return i;
}
/** By day there's a good deal to be seen from the pavement, as far back as the first thing that's in the way. */
function throughTheWindows(i: Inside) {
  const g = gridOf(i);
  for (let x = 0; x < i.w; x++) {
    let t = (i.h - 1) * i.w + x;
    while (t >= 0 && i.room[t] === 0) t -= i.w;
    const front = i.room[t];
    if (t < 0 || !i.rooms[front]?.lit || i.rooms[front].out) continue;
    for (let k = 0; k < 5 && t >= 0 && i.room[t] === front; k++, t -= i.w) {
      i.seen[t] = 1;
      if (g.tall[t]) break;
    }
  }
  for (const o of standing(i)) if (i.seen[o.at]) o.seen = true;
}
/** The far end of it, where the rest of the building would come in. */
function endOf(l: Layout): number {
  const g = gridOf(l), { far } = reach(g, [l.start], (_a, b, what) => (what === 1 || g.solid[b] ? Infinity : 1));
  let best = l.start;
  for (let t = 0; t < far.length; t++) if (far[t] < Infinity && far[t] > far[best] && !l.rooms[l.room[t]].out) best = t;
  return best;
}
function toCell(i: Inside, l: Layout, o: Other, u: number) {
  const g = gridOf(l), cells = i.room.map((q, t) => (l.rooms[q]?.name.includes("cell") && !g.solid[t] && !i.others.some((z) => z !== o && z.at === t) ? t : -1)).filter((t) => t >= 0);
  if (cells.length) o.at = o.was = cells[Math.floor(u * cells.length)];
}

// ------------------------------------------------------------------------------------------ and coming out of it
export type Grade = "ghost" | "clean" | "messy" | "botched";
export const gradeOf = (i: Inside): Grade => (i.lost.length || i.dropped ? "botched" : i.hurt.length || i.bitten.length || i.spotted.length || i.woke > 3 ? "messy" : i.woke || i.noise > 26 ? "clean" : "ghost");
/** What came of it, in the shape the rest of the game already understands, and the place left as they left it. */
export function comeOut(w: World): { search: Search; grade: Grade; chased: number } {
  const i = w.inside!, p: Place | undefined = i.camp ? undefined : w.places[i.place], got = noStores(), chased = standing(i).filter((o) => o.is === 3 && o.kind !== "guard").length, grade = gradeOf(i);
  const s: Search = { got, keys: [], implants: [], papers: [], hours: 0.2 + i.turn * I.hour, woke: i.woke, fight: null, left: false, noise: i.noise, shut: false };
  for (const m of i.mates) {
    if (i.lost.includes(m.who)) continue;
    if (m.off) {
      // gone, and what they had with them
      const g = w.parties.find((x) => x.id === i.party);
      if (g) wentOff(w, g, m.bag);
      continue;
    }
    for (const g of GOODS) got[g] += m.bag.goods[g] ?? 0;
    s.keys.push(...m.bag.keys);
    s.implants.push(...m.bag.implants);
    s.papers.push(...m.bag.papers);
    const q = w.people[m.who];
    learn(q, "scouting", grade === "ghost" ? 0.2 : 0.08);
    if (i.clear) against(q, { brave: 1 }, 2);
  }
  if (i.killed || i.hurt.length || i.bitten.length || i.lost.length) s.fight = { killed: i.killed, left: 0, hurt: i.hurt, bitten: i.bitten, lost: i.lost, rounds: i.rounds, away: true, noise: i.noise };
  if (p) {
    for (const g of GOODS) if (got[g]) p.left[g] = Math.max(0, (p.left[g] ?? 0) - got[g]);
    const keys = new Set(s.keys.map((k) => k.id)), fitted = new Set(s.implants), read = new Set(s.papers);
    p.keys = p.keys.filter((k) => !keys.has(k.id));
    p.implants = p.implants.filter((k) => !fitted.has(k));
    p.paper = p.paper.filter((k) => !read.has(k));
    p.asleep = Math.max(0, p.asleep - i.killed - chased - (i.led ?? 0));
    if (i.doors.some((d) => (outdoors(i, d.a) || outdoors(i, d.b)) && doorIs(d))) p.open = true;
    p.known = Math.max(p.known, i.seen.some((v, t) => v && !outdoors(i, t)) ? 2 : 1) as Place["known"];
    if (emptied(p)) p.known = 3;
    p.been = w.t;
    p.loud = clamp(p.loud + i.noise);
    w.dead.town = Math.max(0, w.dead.town - i.killed);
  }
  w.inside = null;
  return { search: s, grade, chased };
}

// ------------------------------------------------------------------------------------------ what would come of it
export interface Told {
  turns: number;
  stirs: number;
  wakes: number;
  /** some of them are up already, and this would bring them */
  comes: number;
  /** asleep, and passed close enough to feel */
  close: number;
  /** they'd be walking through somebody's lantern light */
  watched: boolean;
  /** something's after them, and so many would get to somebody before it's done */
  caught: number;
  /** every tile it would be heard on */
  heard: number[];
}
/** Stood where they are, against whatever's after them. At two thirds or so they'd nearly always be all right; at a third, one time in seven somebody's bitten. */
export function holding(w: World): number {
  const i = w.inside!, after = standing(i).filter((o) => o.is === 3), up = standing(i).filter((o) => o.is === 2 && o.seen).length;
  if (!after.length) return 9;
  return sum(about(i).filter((m) => !m.bound).map((m) => strikeOdds(w, personOf(w, m), after[0]))) / (sum(after.map((o) => (o.kind === "big" ? 2 : 1))) + up * 0.5);
}
/** Go through it in your head: who that you know of would hear, if these people did this. Nobody's dice are thrown. */
export function foretell(w: World, who: readonly { m: Mate; way: number[]; job: Job | null }[], pace: Pace, { stops = [], misses = false, out: leaving = false }: { stops?: readonly string[]; misses?: boolean; out?: boolean } = {}): Told {
  const i = w.inside!, known = new Set(standing(i).filter((o) => o.seen).map((o) => o.id));
  const copy: Inside = { ...i, doors: i.doors.map((d) => ({ ...d })), uses: i.uses?.map((u) => ({ ...u })), mates: i.mates.map((m) => ({ ...m, trail: [], way: m.way.slice(), job: m.job && { ...m.job }, bag: { ...m.bag, goods: { ...m.bag.goods } } })), others: i.others.map((o) => ({ ...o, trail: [] })), piles: i.piles.map((p) => ({ ...p })), beats: [], room: i.room.slice(), more: 0, throws: 9 };
  const w2: World = { ...w, inside: copy, home: { ...w.home, stores: { ...w.home.stores } } }, movers = who.map((q) => ({ ...q, c: copy.mates.find((m) => m.who === q.m.who)! }));
  for (const q of movers) {
    q.c.way = q.way.slice();
    q.c.pace = pace;
    q.c.job = q.job && { ...q.job };
  }
  // and everybody else gets on with what they're in the middle of, bar whoever'll stop for it
  const rest = about(copy).filter((c) => !c.friend && !movers.some((q) => q.c === c) && (c.way.length || c.job));
  for (const c of rest) if (stops.includes(c.who)) c.way = [];
  const going = [...movers, ...rest.map((c) => ({ c }))];
  let turns = 0, looked = false;
  const close = new Set<number>(), heard = new Set<number>(), eyes = standing(i).filter((o) => o.kind === "guard" && o.is > 0 && o.is < 3 && o.seen).map((o) => [{ at: o.at, face: o.face }, ...roundAhead(i, o, 40)]);
  const hunters = standing(copy).filter((o) => o.is === 3 && o.kind !== "guard").map((o): Hunter => ({ o, got: false, held: 0 }));
  marking = heard;
  for (; turns < 40 && movers.some((q) => !q.c.out && (leaving || q.c.way.length || (q.c.job && !STAYS.has(q.c.job.do)))); turns++) {
    if (leaving) for (const q of movers) if (!q.c.out && !q.c.way.length) leaveBy(copy, q.c);
    for (const q of going.slice().sort((a, b) => a.c.way.length - b.c.way.length)) {
      if (turns) for (const o of copy.others) if (!o.down && o.is < 2 && o.kind !== "folk" && straight(copy.w, o.at, q.c.at) < 1.6) close.add(o.id);
      if (q.c.out) continue;
      if (q.c.way.length) {
        walk(w2, copy, q.c);
        if (leaving && outdoors(copy, q.c.at)) q.c.out = true; // and out of the next one's way
      } else if (q.c.job) {
        const j = q.c.job;
        if (j.do === "strike" || j.do === "shoot") {
          const o = copy.others.find((x) => x.id === j.on);
          noise(copy, q.c.at, j.do === "shoot" ? I.shotHeard : misses || !o || !unaware(o) ? I.fightHeard : I.strikeHeard);
          q.c.job = null;
        } else if (j.do === "ring") {
          if (--j.turns <= 0) {
            const t = copy.things[j.on];
            noise(copy, t.y * copy.w + t.x, I.bellHeard);
            q.c.job = null;
          }
        } else if (j.do === "round") q.c.job = null;
        else {
          const learnt = JSON.stringify(w.people[q.c.who].skills); // practice in your head doesn't count
          work(w2, copy, q.c);
          Object.assign(w.people[q.c.who].skills, JSON.parse(learnt));
        }
      }
    }
    // going by the round they're on, would any of them be looking?
    if (eyes.length && !looked) {
      const g = gridOf(copy);
      looked = about(copy).some((m) => eyes.some((l) => guardSees(copy, g, l[Math.min(turns, l.length - 1)], m.at, m.pace === "creep" && !m.loud)));
    }
    for (const h of hunters) hunt(copy, h, hunters);
  }
  marking = null;
  const out: Told = { turns, stirs: 0, wakes: 0, comes: 0, close: 0, watched: looked, caught: hunters.filter((h) => h.got).length, heard: [...heard] }, target = who.map((q) => (q.job && (q.job.do === "strike" || q.job.do === "shoot") ? q.job.on : -1));
  for (const o of i.others) {
    if (o.down || !known.has(o.id) || target.includes(o.id)) continue;
    const now = copy.others.find((q) => q.id === o.id)!;
    if (o.is < 2 && now.is >= 2) out.wakes++;
    else if (o.is === 0 && now.is === 1) out.stirs++;
    else if (o.is === 2 && now.goal !== o.goal) out.comes++;
    if (now.is < 2 && close.has(o.id)) out.close++;
  }
  return out;
}
