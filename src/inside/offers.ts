// What you could have them do about whatever you've touched, and what would come of each: how long, and who'd hear.
// The first of them is always the quiet, sensible one. Every promise here is worked out by the rules that carry it out.
import data from "../content/world/inside.json";
import { able } from "../world/people";
import type { World } from "../world/types";
import { CALLED, inWords } from "../world/words";
import { between, doorAt, doorIs, gridOf, inReach, OPEN, reach, sees, SHUT, sides, steps, straight, wayBack } from "./floor";
import { about, drillTurns, filling, foretell, I, kickTurns, leaveBy, locked, outdoors, personOf, pickTurns, pileAt, roomIn, shotOdds, spread, standing, strikeOdds, wayTo, type Told } from "./rules";
import type { Door, Inside, Job, Mate, Other, Pace, Pile } from "./types";

export interface Order {
  m: Mate;
  way: number[];
  job: Job | null;
}
export interface Offer {
  id: string;
  says: string;
  note: string;
  /** it'll be heard, or it's a gamble: said in the tag, and the tag's edge */
  bad: boolean;
  pace: Pace;
  orders: Order[];
  told: Told;
  /** everybody out */
  out?: boolean;
}
const SAYS = data.offers;
const n = inWords, turns = (k: number) => (k <= 1 ? "a moment" : `${n(k)} turns`);
/** Who'd hear, of the ones they know about. */
export function hearing(i: Inside, t: Told, r: number): string {
  if (t.watched) return "in plain sight of them";
  if (t.wakes) return t.wakes === 1 ? "wakes one" : `wakes ${n(t.wakes)}`;
  if (t.comes) return t.comes === 1 ? "one comes to it" : `${n(t.comes)} come to it`;
  if (t.stirs) return t.stirs === 1 ? "one stirs" : `${n(t.stirs)} stir`;
  if (t.close) return t.close === 1 ? "close past one of them" : `close past ${n(t.close)} of them`;
  if (standing(i).some((o) => o.seen && o.is < 3)) return r > 5 ? "none of these wake" : "nobody stirs";
  return r <= 1 ? "not a sound" : r <= 3 ? "heard close to" : r <= 6 ? "heard in the next room" : r <= 10 ? "heard right through here" : "heard in the street";
}
const oddsWords = (p: number) => (p > 0.93 ? "sure" : p > 0.84 ? "nine in ten" : p > 0.74 ? "eight in ten" : p > 0.62 ? "two in three" : p > 0.44 ? "even chance" : p > 0.3 ? "one in three" : "a long shot");
const loudest = { creep: 1, walk: 4, run: 9 };

/** Where somebody could stand to get at a tile, the nearest to them first. */
function standsBy(i: Inside, at: number): number[] {
  const g = gridOf(i), out = g.solid[at] ? [] : [at];
  for (const s of sides(g, at)) if (between(g, at, s) === OPEN && !g.solid[s] && !standing(i).some((o) => o.at === s)) out.push(s);
  return out;
}
/** One of them to a spot from which they can reach it, by the shortest way. */
function toReach(i: Inside, m: Mate, at: number, not: ReadonlySet<number> = new Set()): number[] | null {
  if (inReach(gridOf(i), m.at, at) && !not.has(m.at)) return [];
  let best: number[] | null = null;
  for (const s of standsBy(i, at)) {
    if (not.has(s) || about(i).some((q) => q !== m && q.at === s && !q.way.length && q.job)) continue;
    const way = wayTo(i, m.at, s);
    if (way && (!best || way.length < best.length)) best = way;
  }
  return best;
}
/** And the rest of them along behind, if it's any distance. */
function behind(i: Inside, all: Mate[], doing: readonly Mate[], at: number): Order[] {
  const rest = all.filter((m) => !doing.includes(m)), out: Order[] = [];
  if (!rest.length) return out;
  const far = rest.filter((m) => steps(i.w, m.at, at) > 3 || i.room[m.at] !== i.room[at]);
  if (!far.length) return out;
  const spots = spread(i, far, at);
  for (const m of far) {
    const to = spots.get(m.who), way = to === undefined ? null : wayTo(i, m.at, to);
    if (way?.length) out.push({ m, way, job: null });
  }
  return out;
}

/** The first shut-tight door between somebody and somewhere. */
export function lockedOnWay(i: Inside, from: number, to: number): Door | null {
  const g = gridOf(i), { far, via } = reach(g, [from], (a, b, what) => {
    if (what !== OPEN && what !== SHUT) return doorAt(i, a, b)?.kind === "bars" && doorAt(i, a, b)!.lock < 90 ? 8 : Infinity;
    if (g.solid[b] && b !== to) return Infinity;
    if (outdoors(i, b) && !outdoors(i, a) && b !== to) return Infinity;
    const d = what === SHUT ? doorAt(i, a, b) : undefined;
    return 1 + (d ? (locked(i, d, a) ? 8 : 1) : 0);
  });
  if (far[to] === Infinity) return null;
  let on = from;
  for (const next of wayBack(via, from, to)) {
    const d = between(g, on, next) !== OPEN ? doorAt(i, on, next) : undefined;
    if (d && !doorIs(d) && locked(i, d, on)) return d;
    on = next;
  }
  return null;
}

function doorOffers(w: World, i: Inside, all: Mate[], d: Door): Offer[] {
  const out: Offer[] = [], on = i.doors.indexOf(d), side = (m: Mate) => {
    // whichever side of it they can get to
    let best: number[] | null = null;
    for (const t of [d.a, d.b]) {
      if (gridOf(i).solid[t]) continue;
      const way = m.at === t ? [] : wayTo(i, m.at, t);
      if (way && (!best || way.length < best.length)) best = way;
    }
    return best;
  };
  const can = all.map((m) => ({ m, way: side(m) })).filter((q): q is { m: Mate; way: number[] } => !!q.way);
  if (!can.length) return out;
  const from = (q: { m: Mate; way: number[] }) => (q.way.length ? q.way[q.way.length - 1] : q.m.at), add = (id: string, q: { m: Mate; way: number[] }, job: Job, pace: Pace, note: (t: Told) => string, r: number) => {
    const orders: Order[] = [{ m: q.m, way: q.way, job }, ...behind(i, all, [q.m], from(q))], told = foretell(w, orders, pace);
    out.push({ id, says: SAYS[id as keyof typeof SAYS].replace("{who}", personOf(w, q.m).name), note: note(told), bad: r > 5 || told.wakes > 0 || told.watched, pace, orders, told });
  };
  if (doorIs(d)) {
    if (!d.gone && d.kind !== "gap") add("shut", can.sort((a, b) => a.way.length - b.way.length)[0], { do: "shut", on, turns: 1 }, "creep", (t) => hearing(i, t, 1), 1);
    return out;
  }
  if (!can.some((q) => locked(i, d, from(q)))) {
    const near = can.sort((a, b) => a.way.length - b.way.length)[0];
    add("open", near, { do: "open", on, turns: 1 }, "creep", (t) => hearing(i, t, 1), 1);
    return out;
  }
  const by = (f: (m: Mate) => number | null) => can.map((q) => ({ ...q, t: f(q.m) })).filter((q): q is { m: Mate; way: number[]; t: number } => q.t !== null).sort((a, b) => a.t + a.way.length * 0.3 - b.t - b.way.length * 0.3)[0];
  const pick = by((m) => pickTurns(w, personOf(w, m), d)), kick = by((m) => kickTurns(w, personOf(w, m), d)), drill = by((m) => drillTurns(w, personOf(w, m), d));
  if (pick) add("pick", pick, { do: "pick", on, turns: pick.t }, "creep", (t) => `${turns(pick.t)}, ${hearing(i, t, 1)}`, 1);
  if (kick) add("kick", kick, { do: "kick", on, turns: kick.t }, "walk", (t) => `${turns(kick.t)}, ${hearing(i, t, I.kickHeard)}`, I.kickHeard);
  if (drill && (!pick || !kick)) add("drill", drill, { do: "drill", on, turns: drill.t }, "walk", (t) => `${turns(drill.t)}, ${hearing(i, t, I.drillHeard)}`, I.drillHeard);
  return out;
}
function pileOffers(w: World, i: Inside, all: Mate[], p: Pile): Offer[] {
  const out: Offer[] = [], on = i.piles.indexOf(p), one = !!(p.key || p.implant || p.paper);
  for (const how of one ? (["fill"] as const) : (["fill", "grab"] as const)) {
    const free = all.filter((m) => one || roomIn(w, m) >= 1).map((m) => ({ m, way: toReach(i, m, p.at) })).filter((q): q is { m: Mate; way: number[] } => !!q.way).sort((a, b) => a.way.length - roomIn(w, a.m) * 0.3 - b.way.length + roomIn(w, b.m) * 0.3);
    if (!free.length) return out;
    // enough hands to get it all, and not more than can get at it
    const orders: Order[] = [], spots = new Set<number>();
    let left = p.much, most = 0;
    for (const q of free) {
      const way = orders.length ? toReach(i, q.m, p.at, spots) : q.way;
      if (!way) continue;
      const f = filling(w, q.m, { ...p, much: left }, how);
      if (f.much < 1) continue;
      orders.push({ m: q.m, way, job: { do: how, on, turns: f.turns } });
      spots.add(way.length ? way[way.length - 1] : q.m.at);
      most = Math.max(most, f.turns);
      left -= f.much;
      if (left < 1 || orders.length >= 3) break;
    }
    if (!orders.length) return out;
    orders.push(...behind(i, all, orders.map((o) => o.m), p.at));
    const pace: Pace = how === "fill" ? "creep" : "walk", told = foretell(w, orders, pace), r = how === "fill" ? 1 : I.grabHeard, some = one ? 1 : p.much - Math.max(0, left);
    const what = p.of === "key" ? "what's in there" : p.of === "implant" ? "the implant" : p.of === "paper" ? "the papers" : `${some < p.much ? `${some} of the ${p.much}` : some} ${CALLED[p.of]}`;
    out.push({ id: how, says: (one ? SAYS.take : SAYS[how]).replace("{what}", what), note: `${turns(one ? 1 : most)}, ${hearing(i, told, r)}`, bad: told.wakes > 0 || told.watched, pace, orders, told });
  }
  return out;
}
function otherOffers(w: World, i: Inside, all: Mate[], o: Other): Offer[] {
  const out: Offer[] = [], g = gridOf(i), guard = o.kind === "guard", near = all.map((m) => ({ m, way: toReach(i, m, o.at), p: strikeOdds(w, personOf(w, m), o) })).filter((q): q is { m: Mate; way: number[]; p: number } => !!q.way).sort((a, b) => b.p - b.way.length * 0.012 - a.p + a.way.length * 0.012);
  if (near.length) {
    const [q] = near, pace: Pace = o.is < 2 ? "creep" : "walk", orders: Order[] = [{ m: q.m, way: q.way, job: { do: "strike", on: o.id, turns: 1 } }], told = foretell(w, orders, pace);
    // anybody else close by goes at it too, once it's up
    if (o.is >= 2) for (const more of near.slice(1, 3)) {
      const way = toReach(i, more.m, o.at, new Set([q.way.length ? q.way[q.way.length - 1] : q.m.at]));
      if (way && way.length < 6) orders.push({ m: more.m, way, job: { do: "strike", on: o.id, turns: 1 } });
    }
    out.push({ id: "strike", says: (guard ? SAYS.guard : SAYS.strike).replace("{who}", personOf(w, q.m).name), note: `${oddsWords(q.p)}${o.is < 2 ? `, ${hearing(i, told, 1)}` : ""}`, bad: q.p < 0.7 || told.watched, pace, orders, told });
  }
  if (w.home.stores.rounds >= 1) {
    const [q] = all.filter((m) => sees(g, m.at, o.at) && straight(i.w, m.at, o.at) <= 11).map((m) => ({ m, p: shotOdds(w, personOf(w, m), i, m.at, o) })).sort((a, b) => b.p - a.p);
    if (q) {
      const orders: Order[] = [{ m: q.m, way: [], job: { do: "shoot", on: o.id, turns: 1 } }], told = foretell(w, orders, "creep");
      out.push({ id: "shoot", says: SAYS.shoot.replace("{who}", personOf(w, q.m).name), note: `${oddsWords(q.p)}, ${hearing(i, told, I.shotHeard)}`, bad: true, pace: "creep", orders, told });
    }
  }
  return out;
}
function groundOffers(w: World, i: Inside, all: Mate[], at: number): Offer[] {
  const out: Offer[] = [], g = gridOf(i);
  if (outdoors(i, at) && all.some((m) => !outdoors(i, m.at))) return [getOut(w, "walk"), getOut(w, "creep"), getOut(w, "run")].filter((q): q is Offer => !!q);
  if (i.round && outdoors(i, at) && all.every((m) => outdoors(i, m.at)) && i.room[at] !== i.room[all[0].at]) {
    const to = i.room[at] === i.room[i.round.back] ? i.round.back : i.round.front;
    return [{ id: "round", says: SAYS.round, note: `${turns(I.round)}, out in the open`, bad: false, pace: "walk", orders: all.map((m) => ({ m, way: [], job: { do: "round" as const, on: to, turns: 1 } })), told: { turns: I.round, stirs: 0, wakes: 0, comes: 0, close: 0, watched: false, heard: [] } }];
  }
  const spots = spread(i, all.slice().sort((a, b) => steps(i.w, a.at, at) - steps(i.w, b.at, at)), at), orders: Order[] = [];
  for (const m of all) {
    const to = spots.get(m.who), way = to === undefined || to === m.at ? null : wayTo(i, m.at, to);
    if (way?.length) orders.push({ m, way, job: null });
  }
  if (orders.length) for (const pace of ["creep", "walk", "run"] as Pace[]) {
    const told = foretell(w, orders, pace);
    out.push({ id: pace, says: SAYS[pace], note: `${turns(told.turns)}, ${hearing(i, told, loudest[pace])}`, bad: told.wakes > 0 || told.watched || (pace === "run" && told.stirs > 0), pace, orders, told });
  }
  if (i.throws > 0) {
    const thrower = all.filter((m) => straight(i.w, m.at, at) <= I.throwFar && straight(i.w, m.at, at) > 1.5 && sees(g, m.at, at)).sort((a, b) => able(w, personOf(w, b), "hands", "scouting") - able(w, personOf(w, a), "hands", "scouting"))[0];
    if (thrower) {
      const o: Order[] = [{ m: thrower, way: [], job: { do: "throw", on: at, turns: 1 } }], told = foretell(w, o, "creep");
      out.push({ id: "throw", says: SAYS.throw, note: hearing(i, told, I.throwHeard), bad: false, pace: "creep", orders: o, told });
    }
  }
  return out;
}

/** Everybody out, by the nearest way, at whatever pace. */
export function getOut(w: World, pace: Pace): Offer | null {
  const i = w.inside!, orders: Order[] = about(i).map((m) => {
    const c = { ...m, way: [] as number[] };
    leaveBy(i, c);
    return { m, way: c.way, job: null };
  });
  if (!orders.some((o) => o.way.length || outdoors(i, o.m.at))) return null;
  const told = foretell(w, orders, pace);
  return { id: `out:${pace}`, says: SAYS[`out_${pace}` as "out_walk"], note: `${turns(told.turns)}, ${hearing(i, told, loudest[pace])}`, bad: told.wakes > 0, pace, orders, told, out: true };
}
/** What can be done about a tile, or a door: `who` is one of them, or everybody. */
export function offersAt(w: World, at: number, who: string | null, door: Door | null = null): Offer[] {
  const i = w.inside!, all = about(i).filter((m) => !who || m.who === who);
  if (!all.length || i.over) return [];
  if (door && !(door.kind === "gap")) {
    const l = doorOffers(w, i, all, door);
    if (l.length) return l;
  }
  if (!i.seen[at] && !outdoors(i, at)) {
    // nobody's looked in there yet: the most anybody can do is go and see, or see to the door that's in the way
    const d = lockedOnWay(i, all[0].at, at);
    if (d) return doorOffers(w, i, all, d);
  }
  const o = standing(i).find((q) => q.at === at && q.seen);
  if (o) return otherOffers(w, i, all, o);
  const p = i.seen[at] ? pileAt(i, at) : undefined;
  if (p) {
    const l = pileOffers(w, i, all, p);
    if (l.length) return l;
    const d = lockedOnWay(i, all[0].at, at);
    if (d) return doorOffers(w, i, all, d);
  }
  const bell = i.things.findIndex((t) => t.what === "bell" && at === t.y * i.w + t.x);
  if (bell >= 0 && i.seen[at] && !i.ringing) {
    const [q] = all.map((m) => ({ m, way: toReach(i, m, at) })).filter((z): z is { m: Mate; way: number[] } => !!z.way).sort((a, b) => a.way.length - b.way.length);
    if (q) {
      const orders: Order[] = [{ m: q.m, way: q.way, job: { do: "ring", on: bell, turns: 2 } }], told = foretell(w, orders, "creep");
      return [{ id: "ring", says: SAYS.ring, note: "every one of them goes to it", bad: true, pace: "creep", orders, told }];
    }
  }
  const g = gridOf(i);
  let to = at;
  if (g.solid[at]) {
    // the nearest bit of floor to it
    const by = standsBy(i, at);
    if (!by.length) return [];
    to = by.sort((a, b) => steps(i.w, a, all[0].at) - steps(i.w, b, all[0].at))[0];
  }
  const l = groundOffers(w, i, all, to);
  if (l.some((q) => q.id !== "throw")) return l;
  const d = lockedOnWay(i, all[0].at, to);
  return d ? [...doorOffers(w, i, all, d), ...l] : l;
}
/** Go on then. */
export function give(w: World, o: Offer) {
  const i = w.inside!;
  i.going = !!o.out;
  for (const q of o.orders) {
    const m = i.mates.find((z) => z.who === q.m.who)!;
    m.way = q.way.slice();
    m.job = q.job && { ...q.job };
    m.pace = o.pace;
  }
  if (o.out) for (const m of i.mates) m.pace = o.pace;
}
/** Everybody stops where they are. */
export function halt(w: World) {
  const i = w.inside!;
  i.going = false;
  for (const m of i.mates) {
    m.way = [];
    if (!m.away) m.job = null;
  }
}
