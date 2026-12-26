// What you could have them do about whatever you've touched, and what would come of each: how long, and who'd hear.
// The first of them is always the quiet, sensible one. Every promise here is worked out by the rules that carry it out.
import data from "../content/world/inside.json";
import { able, stat } from "../world/people";
import type { World } from "../world/types";
import { CALLED, inWords } from "../world/words";
import { BARS, between, doorAt, doorIs, gridOf, inReach, OPEN, reach, sees, SHUT, sides, sound, steps, straight, WALL, wayBack } from "./floor";
import { about, mine, drillTurns, filling, foretell, I, kickTurns, leaveBy, locked, outdoors, personOf, pickTurns, pileAt, roomIn, shotOdds, spread, standing, strikeOdds, unaware, wayTo, type Told } from "./rules";
import type { Door, Inside, Job, Mate, Other, Pace, Pile, Role } from "./types";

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
  /** whoever was only walking somewhere, and stops where they are for it */
  stops?: string[];
  /** everybody out */
  out?: boolean;
  /** what somebody else's person is being asked for */
  role?: Role;
}
const SAYS = data.offers;
const n = inWords, turns = (k: number) => (k <= 1 ? "a moment" : `${n(k)} turns`);
/** How long, and who'd hear: or only how long, where there's nobody to mind. */
const both = (...said: string[]) => said.filter(Boolean).join(", ");
/** Who'd hear, of the ones they know about. */
export function hearing(i: Inside, t: Told, r: number, out = false): string {
  // with something after them, who else would hear is the least of it
  if (!i.camp && standing(i).some((o) => o.is === 3)) return t.caught ? (t.caught === 1 ? "one gets to you" : `${n(t.caught)} get to you`) : out ? "clear of them" : "before they reach you";
  if (t.watched) return "in plain sight of them";
  if (t.wakes) return t.wakes === 1 ? "wakes one" : `wakes ${n(t.wakes)}`;
  if (t.comes) return t.comes === 1 ? "one comes to it" : `${n(t.comes)} come to it`;
  if (t.stirs) return t.stirs === 1 ? "one stirs" : `${n(t.stirs)} stir`;
  if (t.close) return t.close === 1 ? "close past one of them" : `close past ${n(t.close)} of them`;
  if (i.calm) return "";
  if (standing(i).some((o) => o.seen && o.is < 3 && o.kind !== "folk")) return r > 5 ? "none of these wake" : "nobody stirs";
  return r <= 1 ? "not a sound" : r <= 3 ? "heard close to" : r <= 6 ? "heard in the next room" : r <= 10 ? "heard right through here" : "heard in the street";
}
const risky = (t: Told) => t.wakes > 0 || t.watched || t.caught > 0;
/** What'd come of it. Said to all of them, it stops anybody who was only walking somewhere and isn't wanted for it, unless there's
 * something after them; said to one, the rest get on with whatever they were doing. Anybody with something in hand gets on with that
 * either way, and it's all counted. */
function would(w: World, all: readonly Mate[], orders: Order[], pace: Pace): { orders: Order[]; pace: Pace; stops: string[]; told: Told } {
  const stops = (all.length > 1 && !standing(w.inside!).some((o) => o.is === 3) ? all : []).filter((m) => m.way.length && !m.job && !orders.some((q) => q.m.who === m.who)).map((m) => m.who);
  return { orders, pace, stops, told: foretell(w, orders, pace, { stops }) };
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
export function toReach(i: Inside, m: Mate, at: number, not: ReadonlySet<number> = new Set()): number[] | null {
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

/** The first of them they'd have to get past, if it's only what's standing about that's stopping them. */
export function inTheWay(i: Inside, from: number, to: number): Other | null {
  const g = gridOf(i), known = new Map(standing(i).filter((o) => o.seen && o.kind !== "folk").map((o) => [o.at, o] as const));
  const { far, via } = reach(g, [from], (a, b, what) => ((what !== OPEN && what !== SHUT) || (g.solid[b] && b !== to) || (outdoors(i, b) && !outdoors(i, a) && b !== to) ? Infinity : known.has(b) ? 7 : 1));
  if (far[to] === Infinity) return null;
  for (const t of wayBack(via, from, to)) if (known.has(t) && t !== to) return known.get(t)!;
  return null;
}

/** Is anything that's awake nearer the other side of that door than this one? */
function beyond(i: Inside, d: Door, mine: number): boolean {
  const awake = standing(i).filter((o) => o.is >= 2 && o.kind !== "folk" && o.kind !== "guard");
  if (!awake.length) return false;
  const g = gridOf(i), far = (t: number) => reach(g, [t], (a, b, what) => ((a === d.a && b === d.b) || (a === d.b && b === d.a) || what === WALL || what === BARS || g.solid[b] ? Infinity : 1)).far, here = far(mine), there = far(mine === d.a ? d.b : d.a);
  return awake.some((o) => there[o.at] < here[o.at]);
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
    const orders: Order[] = [{ m: q.m, way: q.way, job }, ...(job.do === "brace" ? [] : behind(i, all, [q.m], from(q)))], t = would(w, all, orders, pace), { told } = t;
    out.push({ id, says: SAYS[(id === "open" && i.calm ? "open_calm" : id) as keyof typeof SAYS].replace("{who}", personOf(w, q.m).name), note: note(told), bad: r > 5 || risky(told), ...t });
  };
  if (doorIs(d)) {
    if (!d.gone && d.kind !== "gap") add("shut", can.sort((a, b) => a.way.length - b.way.length)[0], { do: "shut", on, turns: 1 }, "creep", (t) => hearing(i, t, 1), 1);
    return out;
  }
  // with something on the other side of it that wants to be on this one, it could do with a shoulder
  if (d.kind !== "bars" && d.kind !== "vault" && beyond(i, d, from(can[0]))) {
    const strong = (q: { m: Mate; way: number[] }) => stat(w, personOf(w, q.m), "strength") - q.way.length * 0.5 - (q.m.job?.do === "brace" ? 9 : 0), best = can.slice().sort((a, b) => strong(b) - strong(a))[0], held = about(i).some((m) => m.job?.do === "brace" && m.job.on === on);
    if (best.m.job?.do !== "brace") add("brace", best, { do: "brace", on, turns: 1 }, "walk", () => `${d.hold > 9 ? "it's solid" : d.hold > 4 ? "it's holding" : d.hold > 2 ? "it's giving" : "it's nearly gone"}${held ? ", with somebody on it" : ""}`, 1);
  }
  if (!can.some((q) => locked(i, d, from(q)))) {
    const near = can.sort((a, b) => a.way.length - b.way.length)[0];
    add("open", near, { do: "open", on, turns: 1 }, "creep", (t) => hearing(i, t, 1), 1);
    return out;
  }
  const by = (f: (m: Mate) => number | null) => can.map((q) => ({ ...q, t: f(q.m) })).filter((q): q is { m: Mate; way: number[]; t: number } => q.t !== null).sort((a, b) => a.t + a.way.length * 0.3 - b.t - b.way.length * 0.3)[0];
  const pick = by((m) => pickTurns(w, personOf(w, m), d)), kick = by((m) => kickTurns(w, personOf(w, m), d)), drill = by((m) => drillTurns(w, personOf(w, m), d));
  if (pick) add("pick", pick, { do: "pick", on, turns: pick.t }, "creep", (t) => both(turns(pick.t), hearing(i, t, 1)), 1);
  if (kick) add("kick", kick, { do: "kick", on, turns: kick.t }, "walk", (t) => both(turns(kick.t), hearing(i, t, I.kickHeard)), I.kickHeard);
  if (drill && (!pick || !kick)) add("drill", drill, { do: "drill", on, turns: drill.t }, "walk", (t) => both(turns(drill.t), hearing(i, t, I.drillHeard)), I.drillHeard);
  return out;
}
function pileOffers(w: World, i: Inside, all: Mate[], p: Pile): Offer[] {
  const out: Offer[] = [], on = i.piles.indexOf(p), one = !!(p.key || p.implant || p.paper), plain = one || i.calm; // nobody goes quietly about their own kitchen
  for (const how of plain ? (["fill"] as const) : (["fill", "grab"] as const)) {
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
    const t = would(w, all, orders, how === "fill" ? "creep" : "walk"), { told } = t, r = how === "fill" ? 1 : I.grabHeard, some = one ? 1 : p.much - Math.max(0, left);
    const what = p.of === "key" ? "what's in there" : p.of === "implant" ? "the implant" : p.of === "paper" ? "the papers" : i.calm ? `the ${CALLED[p.of]}` : `${some < p.much ? `${some} of the ${p.much}` : some} ${CALLED[p.of]}`;
    out.push({ id: how, says: (plain ? SAYS.take : SAYS[how]).replace("{what}", what), note: both(turns(one ? 1 : most), hearing(i, told, r)), bad: risky(told), ...t });
  }
  return out;
}
function otherOffers(w: World, i: Inside, all: Mate[], o: Other): Offer[] {
  const out: Offer[] = [], g = gridOf(i), guard = o.kind === "guard", near = all.map((m) => ({ m, way: toReach(i, m, o.at), p: strikeOdds(w, personOf(w, m), o) })).filter((q): q is { m: Mate; way: number[]; p: number } => !!q.way).sort((a, b) => b.p - b.way.length * 0.012 - a.p + a.way.length * 0.012);
  if (near.length) {
    const [q] = near, orders: Order[] = [{ m: q.m, way: q.way, job: { do: "strike", on: o.id, turns: 1 } }];
    // anybody else close by goes at it too, once it's up
    if (o.is >= 2) for (const more of near.slice(1, 3)) {
      const way = toReach(i, more.m, o.at, new Set([q.way.length ? q.way[q.way.length - 1] : q.m.at]));
      if (way && way.length < 6) orders.push({ m: more.m, way, job: { do: "strike", on: o.id, turns: 1 } });
    }
    // if it's any distance, the rest come along, and stop a few steps short of it
    const short = q.way[q.way.length - 4];
    if (q.way.length > 5) orders.push(...behind(i, all, orders.map((x) => x.m), short));
    const t = would(w, all, orders, o.is < 2 ? "creep" : "walk"), { told } = t, { wakes } = foretell(w, orders, t.pace, { stops: t.stops, misses: true }); // and if they missed?
    out.push({ id: "strike", says: (guard ? SAYS.guard : SAYS.strike).replace("{who}", personOf(w, q.m).name), note: both(oddsWords(q.p), o.hp > (unaware(o) ? 3 : 1) ? `and it takes ${n(o.hp)}` : o.is >= 2 ? "" : wakes > told.wakes && !told.caught ? `or wakes ${n(wakes)}` : hearing(i, told, 1)), bad: q.p < 0.7 || told.watched || (1 - q.p) * wakes > 0.9, ...t });
  }
  if (w.home.stores.rounds >= 1) {
    const [q] = all.filter((m) => sees(g, m.at, o.at) && straight(i.w, m.at, o.at) <= 11).map((m) => ({ m, p: shotOdds(w, personOf(w, m), i, m.at, o) })).sort((a, b) => b.p - a.p);
    if (q) {
      const t = would(w, all, [{ m: q.m, way: [], job: { do: "shoot", on: o.id, turns: 1 } }], "creep");
      out.push({ id: "shoot", says: SAYS.shoot.replace("{who}", personOf(w, q.m).name), note: both(oddsWords(q.p), hearing(i, t.told, I.shotHeard)), bad: true, ...t });
    }
  }
  return out;
}
function groundOffers(w: World, i: Inside, all: Mate[], at: number): Offer[] {
  const out: Offer[] = [], g = gridOf(i);
  if (outdoors(i, at) && all.some((m) => !outdoors(i, m.at))) return waysOut(w);
  if (i.round && outdoors(i, at) && all.every((m) => outdoors(i, m.at)) && i.room[at] !== i.room[all[0].at]) {
    const to = i.room[at] === i.room[i.round.back] ? i.round.back : i.round.front;
    return [{ id: "round", says: SAYS.round, note: `${turns(I.round)}, out in the open`, bad: false, pace: "walk", orders: all.map((m) => ({ m, way: [], job: { do: "round" as const, on: to, turns: 1 } })), told: { turns: I.round, stirs: 0, wakes: 0, comes: 0, close: 0, watched: false, caught: 0, heard: [] } }];
  }
  const spots = spread(i, all.slice().sort((a, b) => steps(i.w, a.at, at) - steps(i.w, b.at, at)), at), orders: Order[] = [];
  for (const m of all) {
    const to = spots.get(m.who), way = to === undefined || to === m.at ? null : wayTo(i, m.at, to);
    if (way?.length) orders.push({ m, way, job: null });
  }
  if (orders.length) for (const pace of paces(i)) {
    const t = would(w, all, orders, pace), { told } = t;
    out.push({ id: pace, says: SAYS[pace], note: both(turns(told.turns), hearing(i, told, loudest[pace])), bad: risky(told) || (pace === "run" && told.stirs > 0), ...t });
  }
  if (i.throws > 0) {
    const thrower = all.filter((m) => straight(i.w, m.at, at) <= I.throwFar && straight(i.w, m.at, at) > 1.5 && sees(g, m.at, at)).sort((a, b) => able(w, personOf(w, b), "hands", "scouting") - able(w, personOf(w, a), "hands", "scouting"))[0];
    if (thrower) {
      const t = would(w, all, [{ m: thrower, way: [], job: { do: "throw", on: at, turns: 1 } }], "creep");
      out.push({ id: "throw", says: SAYS.throw, note: hearing(i, t.told, I.throwHeard), bad: false, ...t });
    }
  }
  return out;
}

/** Somebody who's got something to do already is the last to be asked. */
const tied = (m: Mate) => (m.job ? 12 : m.way.length ? 6 : 0);
/** Something that's been laid out to be used, or somebody to talk to. What it says is up to whoever laid it out. */
function useOffers(w: World, i: Inside, all: Mate[], at: number): Offer[] {
  const out: Offer[] = [];
  i.uses?.forEach((u, on) => {
    const tiles = u.who === undefined ? u.tiles : [...u.tiles, i.others.find((o) => o.id === u.who)?.at ?? -1];
    if (!u.on || !tiles.includes(at)) return;
    const free = all.map((m) => ({ m, way: tiles.map((t) => toReach(i, m, t)).filter((x): x is number[] => !!x).sort((a, b) => a.length - b.length)[0] })).filter((q) => !!q.way).sort((a, b) => a.way.length + tied(a.m) - b.way.length - tied(b.m)), orders: Order[] = [], stood = new Set<number>();
    for (const q of free) {
      if (orders.length >= u.hands) break;
      const way = orders.length ? tiles.map((t) => toReach(i, q.m, t, stood)).filter((x): x is number[] => !!x).sort((a, b) => a.length - b.length)[0] : q.way;
      if (!way) continue;
      orders.push({ m: q.m, way, job: { do: "use", on, turns: 1 } });
      stood.add(way.length ? way[way.length - 1] : q.m.at);
    }
    if (!orders.length) return;
    const t = would(w, all, orders, u.r > 1 ? "walk" : "creep"), { told } = t;
    out.push({ id: `use:${u.id}`, says: "", note: both(turns(Math.max(1, Math.ceil(u.turns / orders.length))), hearing(i, told, u.r)), bad: u.r > 5 || told.wakes > 0 || told.caught > 0, ...t });
  });
  return out;
}

/** The likeliest pace first: nobody creeps with something at their heels, or in their own kitchen. */
const paces = (i: Inside): Pace[] => (standing(i).some((o) => o.is === 3) ? ["run", "walk", "creep"] : i.calm ? ["walk", "creep", "run"] : ["creep", "walk", "run"]);
export const waysOut = (w: World): Offer[] => paces(w.inside!).map((p) => getOut(w, p)).filter((o): o is Offer => !!o);
/** Everybody out, by the nearest way, at whatever pace. */
export function getOut(w: World, pace: Pace): Offer | null {
  const i = w.inside!, orders: Order[] = mine(i).map((m) => {
    const c = { ...m, way: [] as number[] };
    leaveBy(i, c);
    return { m, way: c.way, job: null };
  });
  if (!orders.some((o) => o.way.length || outdoors(i, o.m.at))) return null;
  const told = foretell(w, orders, pace, { out: true });
  return { id: `out:${pace}`, says: SAYS[`out_${pace}` as "out_walk"], note: both(turns(told.turns), hearing(i, told, loudest[pace], true)), bad: told.wakes > 0 || told.caught > 0, pace, orders, told, out: true };
}
/** What can be done about a tile, or a door: `who` is one of them, or everybody. */
export function offersAt(w: World, at: number, who: string | null, door: Door | null = null): Offer[] {
  const i = w.inside!, ours = mine(i), one = who && ours.some((m) => m.who === who) ? who : null, free = ours.filter((m) => m.job?.do !== "watch");
  // whoever's keeping watch stays put, unless it's them you've picked out or there's nobody else
  const all = one ? ours.filter((m) => m.who === one) : free.length ? free : ours;
  if (!all.length || i.over) return [];
  if (i.uses && !standing(i).some((q) => q.at === at && q.seen && q.kind !== "folk")) {
    const l = useOffers(w, i, all, at);
    if (l.length) return l;
  }
  if (door && !(door.kind === "gap")) {
    const l = doorOffers(w, i, all, door);
    // an open door's there to be gone through, before it's there to be shut
    if (doorIs(door) && !gridOf(i).solid[at]) return [...groundOffers(w, i, all, at).filter((q) => q.id !== "throw" && (q.id !== "run" || !l.length)), ...l];
    if (l.length) return l;
  }
  if (!i.seen[at] && !outdoors(i, at)) {
    // nobody's looked in there yet: the most anybody can do is go and see, or see to the door that's in the way
    const d = lockedOnWay(i, all[0].at, at);
    if (d) return doorOffers(w, i, all, d);
  }
  const o = standing(i).find((q) => q.at === at && q.seen && q.kind !== "folk");
  if (o) {
    const l = otherOffers(w, i, all, o), d = l.length ? null : lockedOnWay(i, all[0].at, at);
    return d ? doorOffers(w, i, all, d) : l;
  }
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
      return [{ id: "ring", says: SAYS.ring, note: "every one of them goes to it", bad: true, ...would(w, all, [{ m: q.m, way: q.way, job: { do: "ring", on: bell, turns: 2 } }], "creep") }];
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
/** What one of them could do without going anywhere: yours, or somebody you can only ask. */
export function offersFor(w: World, who: string): Offer[] {
  const i = w.inside!, m = about(i).find((q) => q.who === who), out: Offer[] = [];
  if (!m || i.over || i.calm || i.uses) return out;
  const p = personOf(w, m), told = (orders: Order[], pace: Pace = "creep") => foretell(w, orders, pace);
  if (m.friend) {
    const brave = m.machine || p.nature.brave >= 0, street = i.room.findIndex((r) => r === 0), t = told([{ m: { ...m, at: street } as Mate, way: [], job: { do: "shout", on: street, turns: 1 } }]);
    const roles: [Role, string][] = [
      ["with", m.machine ? "carries what it's given" : p.nature.generous < 0 && p.nature.patient <= 0 ? "with both arms out" : p.nature.patient < 0 ? "and touches everything" : "and carries what they can"],
      ["door", m.machine ? "nothing will look at it" : brave ? "hits whatever comes in" : "till something comes in"],
      ["noise", i.camp ? "their guards go and look" : t.wakes + t.comes ? `${n(t.wakes + t.comes)} of these go to it, and get walked off` : "whatever's up goes to it"],
    ];
    for (const [role, note] of roles) if (role !== m.friend) out.push({ id: `role:${role}`, says: SAYS[`role_${role}` as "role_with"].replace("{who}", p.name), note, bad: false, pace: "creep", orders: [], told: { ...t, heard: role === "noise" ? shoutHeard(i, street) : [] }, role });
    return out;
  }
  if (m.job?.do !== "watch") {
    const orders: Order[] = [{ m, way: [], job: { do: "watch", on: m.at, turns: 1 } }];
    out.push({ id: "watch", says: SAYS.watch, note: "stays put, and hits the first thing through", bad: false, pace: "creep", orders, told: { turns: 1, stirs: 0, wakes: 0, comes: 0, close: 0, watched: false, caught: 0, heard: [] } });
  }
  // whoever's worst off, within arm's reach
  const g = gridOf(i), poorly = about(i).filter((q) => !q.bound && !q.machine && personOf(w, q).hurt > 13 && (q === m || inReach(g, m.at, q.at))).sort((a, b) => personOf(w, b).hurt - personOf(w, a).hurt)[0];
  if (poorly) {
    const orders: Order[] = [{ m, way: [], job: { do: "bind", on: i.mates.indexOf(poorly), turns: I.bindTurns } }], t = told(orders), good = i.mates.some((q) => (q.bag.goods.medicine ?? 0) >= 1);
    out.push({ id: "bind", says: poorly === m ? SAYS.bind_me : SAYS.bind.replace("{who}", personOf(w, poorly).name), note: both(turns(I.bindTurns), good ? "with what's in the bags" : "with a sleeve", hearing(i, t, 1)), bad: false, pace: "creep", orders, told: t });
  }
  return out;
}
const shoutHeard = (i: Inside, at: number) => {
  const far = sound(gridOf(i), at, I.shoutHeard + 0.01), out: number[] = [];
  for (let t = 0; t < far.length; t++) if (far[t] <= I.shoutHeard) out.push(t);
  return out;
};
/** Go on then. */
export function give(w: World, o: Offer) {
  const i = w.inside!;
  if (o.role) {
    const m = i.mates.find((q) => q.friend && !q.off);
    if (m) Object.assign(m, { friend: o.role, way: [], job: null, shouts: 0 });
    return;
  }
  i.going = !!o.out;
  for (const m of i.mates) if (o.stops?.includes(m.who)) m.way = [];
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
  for (const m of i.mates) if (!m.friend) {
    m.way = [];
    if (!m.away && m.job?.do !== "brace" && m.job?.do !== "watch") m.job = null; // whoever's got their back to a door stays there
  }
}
