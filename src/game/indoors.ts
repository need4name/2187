// Going through a building with them: what you've touched, what they could do about it, and their turns going by while
// they do it. The rules of all that are in src/inside; this only keeps hold of what you're in the middle of. Nothing in
// here is saved: put the game down half way through a building and it opens with them standing where they were.
import data from "../content/world/inside.json";
import { Own, STOPS } from "../inside/bot";
import { give, halt, inTheWay, offersAt, offersFor, waysOut, type Offer } from "../inside/offers";
import { about, busy, comeOut, mine, goInside, laden, outdoors, shelfAt, sight, roundAhead, standing, tilesOf, turn, up, watched, type Grade } from "../inside/rules";
import { nextLine, reply, scene } from "../opening/rules";
import { atDoor, bagged, settled, whisper, type Whisper } from "../tell/inside";
import { gridOf, inReach } from "../inside/floor";
import { overTheWall, raided } from "../inside/raid";
import type { Inside } from "../inside/types";
import { clamp, inTurn } from "../world/dice";
import { tell } from "../world/lives";
import { partyPeople, whereIs } from "../world/places";
import { cameOut } from "../world/trips";
import type { World } from "../world/types";
import { cap } from "../world/words";
import type { Floor } from "./messages";
import { tintOf } from "./scenery";
import type { Game } from "./types";

/** Seconds on screen to a turn: with you, and when they've been left to it. */
export const TURN = 0.3, OWN = 0.17;
/** And when it's all going on without you. */
const SLOW = 0.62;
/** Somewhere things are kept, that's got nothing on it any more. */
const BARE = ["**Nothing worth having** on there. Somebody's been.", "**Picked over.** What's left is what nobody wanted.", "**Nothing on there** you'd carry home.", "**Somebody's had the best of that.**"];
const bareAt = (i: Inside, at: number) => {
  const k = shelfAt(i, at);
  return k >= 0 && tilesOf(i, i.things[k]).every((t) => i.seen[t]) && !i.piles.some((p) => p.much > 0 && p.on === k);
};
/** However long you leave them waiting, somebody looks round after this many turns. */
const WAIT = 5, MOST = 40;

export interface Indoors {
  /** just this one, or everybody */
  who: string | null;
  /** what you've touched: a tile, or a door */
  at: number | null;
  door: number | null;
  offers: Offer[];
  /** the ways out of here are what's being offered */
  out: boolean;
  /** turns are going by, and how many have since you last said something; `waits`: that's all they were told to do */
  run: boolean;
  ran: number;
  waits: boolean;
  clock: number;
  /** left to get on with it by themselves */
  own: Own | null;
  said: Whisper | null;
  /** said in place of how things stand: about the last thing you touched */
  note: string | null;
  pointed: Set<string>;
}
export const newIndoors = (w: World): Indoors => ({ who: null, at: null, door: null, offers: [], out: false, run: false, ran: 0, waits: false, clock: 0, own: null, said: w.inside && !w.inside.turn && !w.opening ? atDoor(w) : null, note: null, pointed: new Set() });

/** In they go, with you. */
export function enter(g: Game, party: string) {
  const { w, ui } = g, p = w.parties.find((q) => q.id === party);
  if (!p || p.state === "back" || !partyPeople(w, p).length) return;
  if (p.to.kind === "camp") overTheWall(w, p);
  else if (p.to.kind === "place") goInside(w, p);
  else return;
  ui.pages = [];
  ui.run = null;
  ui.saying = null;
  ui.indoors = newIndoors(w);
}
const clear = (u: Indoors) => {
  u.at = u.door = null;
  u.offers = [];
  u.out = false;
  u.note = null;
};

/** The day it happened has things to say, and they're heard before anything else is done. */
function firstDay(g: Game, a: string): boolean {
  const { w, ui } = g, o = w.opening!, u = (ui.indoors ??= newIndoors(w)), [, what, x = ""] = a.split(":"), was = o.scene;
  if (what === "skip") {
    if (o.auto) return true;
    if (u.run) stopHere(u);
    const on = !u.out;
    clear(u);
    u.out = on;
    return true;
  }
  if (what === "later") {
    o.over = true;
    return true;
  }
  if (what === "say") reply(w, Number(x));
  else if (o.auto || what === "out" || what === "leave") return true;
  else if (o.lines.length) nextLine(w);
  else return !w.inside;
  clear(u);
  u.said = null;
  if (o.scene !== was) ui.indoors = newIndoors(w);
  return true;
}

export function indoorsAct(g: Game, a: string) {
  const { w, ui } = g;
  if (w.opening && firstDay(g, a)) return;
  const i = w.inside;
  if (!i) return;
  const u = (ui.indoors ??= newIndoors(w)), [, what, x = "", y = ""] = a.split(":");
  if (i.over) return finish(g);
  switch (what) {
    case "tap": {
      const at = Number(x), door = y === "" ? null : Number(y);
      if (u.run) stopHere(u); // hold on, everybody: this
      if (!(at >= 0 && at < i.room.length) || (door !== null && !i.doors[door])) return;
      // one of your own: just them, then
      const m = about(i).find((q) => q.at === at);
      if (m && door === null) return pick(w, u, m.who);
      // touching the same thing twice means the first thing on offer
      if (u.offers.length && u.at === at && u.door === door && !u.offers[0].bad) return choose(g, 0);
      const l = offersAt(w, at, u.who, door === null ? null : i.doors[door]), first = l.some((o) => o.id !== "throw") ? null : inTheWay(i, (mine(i).find((q) => q.who === u.who) ?? mine(i)[0] ?? about(i)[0]).at, at);
      clear(u);
      u.at = first ? first.at : at;
      u.door = first ? null : door;
      u.offers = first ? offersAt(w, first.at, u.who) : l;
      if (first) u.note = first.is === 0 ? "**That one's in the way**, fast asleep." : first.is === 1 ? "**That one's in the way**, and it's restless." : "**That one's in the way.**";
      else if (!i.calm && !i.uses && bareAt(i, at)) u.note = BARE[at % BARE.length];
      else if (!l.length && mine(i).some((q) => (!u.who || q.who === u.who) && inReach(gridOf(i), q.at, at))) u.note = "Nothing to be done with that.";
      else if (!l.length) u.note = i.seen[at] || outdoors(i, at) ? `${u.who ? w.people[u.who].name : "Nobody"} can${u.who ? "'t" : ""} get there.` : "Nobody knows what's in there.";
      return;
    }
    case "do":
      return choose(g, Number(x));
    case "who":
      return pick(w, u, x);
    case "on":
      if (u.run) return;
      clear(u);
      return go(u, !busy(i));
    case "stop":
      return stopHere(u);
    case "out": {
      if (u.out) return clear(u);
      clear(u);
      u.who = null;
      u.out = true;
      u.offers = waysOut(w);
      return;
    }
    case "leave":
      clear(u);
      u.who = null;
      u.own = new Own("careful");
      u.own.think(w);
      return go(u);
  }
}
/** Just this one: what they could do where they are, or what somebody else's person could be asked for. */
function pick(w: World, u: Indoors, who: string) {
  if (u.run) stopHere(u);
  const was = u.who;
  clear(u);
  u.who = was === who || !about(w.inside!).some((m) => m.who === who) ? null : who;
  if (u.who) u.offers = offersFor(w, who);
}
/** Hold on. They all remember what they were doing, and go on with it unless they're told something else. */
function stopHere(u: Indoors) {
  u.run = false;
  u.own = null;
  clear(u);
}
function choose(g: Game, k: number) {
  const { w, ui } = g, u = ui.indoors!, o = u.offers[k];
  if (!o || u.run) return;
  if (o.out) halt(w);
  w.flags.hands = Math.max(w.flags.hands ?? 0, /^(creep|walk|run|out)/.test(o.id) ? 1 : 2);
  give(w, o);
  clear(u);
  go(u);
}
function go(u: Indoors, waits = false) {
  u.run = true;
  u.waits = waits;
  u.ran = 0;
  u.clock = 0;
  u.said = null;
}

/** So many seconds on screen. True when a turn's gone by. */
export function indoorsBeat(g: Game, seconds: number): boolean {
  const { w, ui } = g, i = w.inside!, u = (ui.indoors ??= newIndoors(w)), o = w.opening;
  if (o?.auto && !u.run) {
    go(u);
    u.clock = SLOW * 2;
  }
  if (!u.run) return false;
  u.clock -= seconds;
  if (u.clock > 0) return false;
  u.clock += u.own ? OWN : TURN;
  if (u.clock <= 0) u.clock = u.own ? OWN : TURN;
  if (i.over) {
    finish(g);
    return true;
  }
  const beats = turn(w);
  if (o) {
    const at = o.scene, had = o.lines.length;
    scene(w, beats);
    if (o.auto) {
      u.clock = SLOW;
      return true;
    }
    if (o.scene !== at) {
      ui.indoors = newIndoors(w);
      return true;
    }
    if (o.lines.length > had || (o.lines.length && u.run)) {
      // somebody's talking: stop and hear it, and leave whatever they were doing half done
      u.run = false;
      u.said = null;
      clear(u);
      return true;
    }
  }
  const says = whisper(w, beats, u.pointed), stop = beats.some((b) => STOPS.has(b.is));
  u.ran++;
  if (says) u.said = says;
  else if (u.ran > 3) u.said = null;
  if (i.over) {
    // a moment to see the last of them through the door
    u.clock = 0.45;
    return true;
  }
  if (u.own) {
    if (u.own.watchful(w) || !busy(i) || stop) u.own.think(w);
    return true;
  }
  const fighting = standing(i).some((o) => o.is === 3) && !i.going, idle = !busy(i) && !fighting;
  if (stop && !(i.going && !beats.some((b) => b.is === "hurt" || b.is === "bitten" || b.is === "lost" || b.is === "locked" || b.is === "stuck"))) u.run = false;
  else if (idle && (u.ran >= WAIT || !u.waits)) u.run = false;
  else if (u.ran > MOST) u.run = false;
  if (!u.run && !u.said) u.said = settled(w, u.pointed);
  if (u.who && !about(i).some((m) => m.who === u.who)) u.who = null;
  return true;
}

// ------------------------------------------------------------------------------------------ and out again
const HEARD_OF: Record<Grade, [quiet: number, hard: number]> = { ghost: [1.5, 0], clean: [0.5, 0], messy: [0, 0.8], botched: [0, 0] };
function finish(g: Game) {
  const { w, ui } = g, i = w.inside!, p = w.parties.find((q) => q.id === i.party), had = bagged(i), camp = i.camp, place = i.place, spotted = i.spotted.slice(), down = i.others.filter((o) => o.down && o.kind === "guard").length, words = data.grades[camp && spotted.length ? "messy" : "ghost"];
  const { search, grade, chased } = comeOut(w);
  ui.indoors = null;
  if (!p) return;
  if (camp) {
    p.keys = p.keys ?? [];
    raided(w, p, search, spotted, down);
  } else {
    const [quiet, hard] = HEARD_OF[grade];
    w.name.quiet = clamp(w.name.quiet + quiet, -50, 100);
    w.name.hard = clamp(w.name.hard + hard, -50, 100);
    p.behind += chased; // out of the door after them
    cameOut(w, p, search);
  }
  const lead = partyPeople(w, p)[0];
  if (!lead) return;
  const l = camp ? words : data.grades[grade], line = inTurn(w, `out:${camp ? (spotted.length ? "messy" : "ghost") : grade}`, l), says = `${line}${had ? ` ${cap(had)}.` : ""}${chased ? " Some of them are coming out after us." : ""}`;
  ui.saying = { who: lead.id, where: `${lead.name}, outside ${camp ? w.camps[camp].name : whereIs(place)}`, words: says, at: w.t, party: p.id };
  if (!camp) tell(w, "found", `${lead.name}, outside ${whereIs(place)}: ${says}`, lead.id);
}

// ------------------------------------------------------------------------------------------ what the board needs
/** The floor as it is, for drawing: what's been seen of it, who's where and how they got there this turn. */
export function floorOf(g: Game): Floor | null {
  const { w, ui } = g, i = w.inside;
  if (!i) return null;
  // on an ordinary morning there's nothing to be careful of, and you can see right in through the glass
  const u = (ui.indoors ??= newIndoors(w)), now = i.calm ? new Uint8Array(i.room.length).fill(1) : sight(i), seen = i.seen.map((s, t) => (now[t] ? 2 : s ? 1 : 0)), lead = about(i).find((m) => m.who === u.who) ?? about(i)[0], marks = u.run ? [] : u.offers;
  const middle = [u.at, lead?.at].filter((t): t is number => t != null);
  return {
    id: `${i.place}:${i.party}`, turn: i.turn, secs: u.own ? OWN : TURN, running: u.run, uses: [...(i.uses ?? []).filter((q) => q.on).flatMap((q) => q.tiles), ...(i.marks ?? [])],
    w: i.w, h: i.h, room: i.room, rooms: i.rooms, doors: i.doors, things: i.things, glass: i.glass, dark: i.dark, kind: i.kind,
    piles: i.piles.filter((p) => p.much > 0 && i.seen[p.at]),
    mates: i.mates.filter((m) => up(i, m) && !m.away).map((m) => ({ who: m.who, trail: [m.was, ...m.trail], left: m.left, low: m.pace === "creep" && m.job?.do !== "watch", does: m.job && !m.way.length ? m.job.do : null, pack: laden(w, m), on: u.who === m.who, ...(m.friend ? { theirs: tintOf(w, w.people[m.who].camp), machine: !!m.machine } : {}) })),
    lost: i.mates.filter((m) => i.lost.includes(m.who)).map((m) => ({ who: m.who, at: m.at, left: m.left })),
    others: i.others.filter((o) => (o.down ? o.seen : now[o.at] || now[o.was] || o.felt === i.turn || (o.seen && o.is < 2))).map((o) => ({ id: o.id, trail: [o.was, ...o.trail], is: o.down ? ("down" as const) : o.is, kind: o.kind, ...(w.opening ? { name: o.name ?? (o.id < 100 ? `any:${o.id * 5 + 2}` : undefined), stopped: !!o.stopped, talks: !!i.uses?.some((q) => q.on && q.who === o.id) } : {}), ...(!o.down && !now[o.at] && o.felt === i.turn ? { glow: o.fails ? ("cold" as const) : ("warm" as const) } : {}), cold: !!i.camp && w.camps[i.camp]?.temper === "machines", left: o.left, rags: o.rags, hair: o.hair, clear: !!now[o.at] || !!now[o.was], next: o.kind === "guard" && now[o.at] ? [o.at, ...roundAhead(i, o, 5).map((q) => q.at)].filter((t, k, l) => t !== l[k - 1]) : [] })),
    held: i.held && i.seen[i.held.at] ? i.held : null,
    seen, beats: i.beats.filter((b) => ["noise", "blow", "down", "hurt", "bitten", "lost", "shot", "missed", "thrown", "bang", "broke", "turned", "through", "shuts"].includes(b.is)),
    mark: { at: u.at, door: u.door, ways: marks.length ? marks[0].orders.filter((o) => o.way.length).map((o) => [o.m.at, ...o.way]) : [], heard: marks.map((o) => ({ tiles: o.told.heard, bad: o.bad })).filter((q) => q.tiles.length) },
    watched: i.camp ? watched(i) : [],
    ...(i.camp && w.camps[i.camp] ? { tint: tintOf(w, i.camp) } : {}),
    middle,
  };
}
