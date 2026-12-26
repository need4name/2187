// Nights. The dead come to the wall every night there is one, a few or a great many; half an hour at a time they press
// on it and the watch thins them out. A quiet night settles itself. A bad one can be yours to run: who stands where,
// lamps or none, guns or quiet, and what to do when a stretch gives way.
import { hashSeed } from "../lineage/rng";
import { dayOf, hourOf, isDark, light, weatherOf } from "./calendar";
import { put } from "./calls";
import { N, PLACE, TIERS } from "./content";
import { clamp, dice, sum, whole } from "./dice";
import { battle, scuffle, wears } from "./fights";
import { foreman, mood, settlersWatching, worst } from "./home";
import { stretches } from "./land";
import { die, tell } from "./lives";
import { pickings } from "./metal";
import { discover } from "./story";
import { able, ageOf, athome, hasMark, heavy, heads, isChild, learn, mark, ours, skill, stat, strainOn } from "./people";
import { teach } from "./script";
import { together } from "./ties";
import { POSTS, type Person, type Post, type Siege, type World } from "./types";
import { called, cap, inWords, listed, roughly } from "./words";

export const SIDE: Record<Post, string> = { gate: "at the gate", north: "on the north side", east: "on the east side", south: "on the south side", west: "on the west side" };
const OFF: Record<Post, string> = { gate: "out past the gate", north: "off to the north", east: "off to the east", south: "off to the south", west: "off to the west" };
const BIG_ONE = ["One of them that used to lift things for a living.", "Arms like something off a crane. They are off a crane.", "It isn't climbing. It's knocking.", "It's not after us. It's after the wall."];
const OVER = ["One's over the top, {side}.", "There's one in the yard. It came over {side}, up the backs of the others.", "One got its hands over the edge {side}. Then the rest of it.", "Something's just gone past me, {side}. Behind you!"];
const every = (n: number): Record<Post, number> => ({ gate: n, north: n, east: n, south: n, west: n });
/** Everyone who could hold something tonight. */
export const hands = (w: World) => athome(w).filter((p) => !isChild(w, p) && ageOf(w, p) >= 14 && p.hurt < 72 && p.sick < 45 && !heavy(w, p));
export const onWall = (w: World) => (w.siege ? hands(w).filter((p) => w.siege!.guards[p.id]) : hands(w).filter((p) => p.job === "watch"));

/** How many come on an ordinary night: more people, more smoke, more noise and more light bring more of them. */
export function crowd(w: World): number {
  const r = dice(w), h = w.home, loud = Math.max(0, ...Object.entries(w.places).filter(([id]) => PLACE[id].far < 900).map(([, p]) => p.loud));
  const town = clamp(w.dead.town / w.dead.first, 0.05, 1.5), base = N.crowdFirst + heads(w) * N.crowdEach + (h.warm === "wood" && weatherOf(w, dayOf(w.t)).heat < 9 ? N.crowdSmoke : 0) + loud * N.crowdLoud + (h.lit ? h.yard.lamps * 0.35 : 0);
  return Math.max(0, Math.round(base * town * (0.55 + r.next() * 0.9) * [0.75, 1, 1.25][w.hard] * (w.below.phase === 4 ? 0.05 : 1) + w.dead.follow));
}

/** The ones that are only about: a few by day, and after dark more of them than anybody likes. They're not at the wall yet. */
export function prowling(w: World): number {
  if (w.below.phase === 4) return 0; // gone, one night, and nobody knows where
  const day = dayOf(w.t), late = isDark(w.t) || hourOf(w.t) > light(day).dusk - 0.8, some = 0.8 + ((hashSeed(w.seed, `about${day}`) % 1000) / 1000) * 0.4;
  return Math.round((late ? 16 + Math.min(24, heads(w) * 0.6) + (w.home.lit ? Math.min(6, w.home.yard.lamps) : 0) : 6) * clamp(w.dead.town / w.dead.first, 0.1, 1.2) * some);
}
/** Everything outside, as somebody on the wall would count it. */
/** The ones that have come for the wall. */
const comeFor = (w: World) => (w.siege && !w.siege.done && w.siege.who === "dead" ? w.siege.coming + sum(POSTS.map((p) => w.siege!.on[p])) : 0);
/** How many there are out there tonight. On a bad night nobody counts the ones that are only passing. */
export const outsideNow = (w: World) => comeFor(w) + (w.siege?.played || w.calls.some((c) => c.what === "bad_night") ? 0 : prowling(w));

/** Where everyone stands when nobody's said otherwise: the weak side and the side they're coming from get the most. */
export function placeGuards(w: World, s: Siege) {
  const fit = hands(w).sort((a, b) => fights(w, b) - fights(w, a)), said = fit.filter((p) => p.job === "watch" || s.all), long = stretches(w.home);
  const need = Object.fromEntries(POSTS.map((p) => [p, 0.5 + s.on[p] + s.bigs.filter((b) => b.at === p).length * 9 + (p === s.from ? s.coming * 0.16 : s.coming * 0.03) + (100 - w.home.wall[p].health) * 0.05 + long[p] * 0.004])) as Record<Post, number>;
  s.guards = {};
  // if nobody's been told to, the two who are best at it are up there anyway
  for (const p of said.length ? said : fit.slice(0, 2)) {
    const at = POSTS.reduce((a, b) => (need[b] > need[a] ? b : a));
    s.guards[p.id] = at;
    need[at] = need[at] * 0.45 - 0.2;
  }
  const mates = s.hidden ? 0 : s.all ? Math.floor(w.home.settlers * 0.6) : settlersWatching(w);
  s.mates = every(0);
  const left = Object.fromEntries(POSTS.map((p) => [p, 0.4 + s.on[p] + (p === s.from ? s.coming * 0.12 : 0) + (100 - w.home.wall[p].health) * 0.05])) as Record<Post, number>;
  for (let i = 0; i < mates; i++) {
    const at = POSTS.reduce((a, b) => (left[b] > left[a] ? b : a));
    s.mates[at]++;
    left[at] *= 0.7;
  }
}
const fights = (w: World, p: Person) => Math.max(able(w, p, "strength", "fighting"), able(w, p, "senses", "shooting"));

export function begin(w: World, n: number, how: { from?: Post; played?: boolean; till?: number } = {}): Siege {
  const r = dice(w), day = dayOf(w.t), { dawn } = light(hourOf(w.t) > 12 ? day + 1 : day), late = (hourOf(w.t) > 12 ? day + 1 : day) * 24 + dawn, heat = weatherOf(w, dayOf(late)).heat;
  // on the nights they come in numbers: some that used to lift for a living, and now and then one that only stands and listens
  const ph = w.below.phase, bigs = n >= 30 && day >= N.bigOnesFrom ? Math.min(4, whole(r, ((n - 18) / N.bigOnes) * (0.7 + ph * 0.12))) : 0, ear = n >= N.standsOff && r.chance(ph ? 0.75 : 0.3) ? r.pick(POSTS) : null;
  const s: Siege = {
    t: w.t, till: how.till ?? late + (heat < 4 ? 2.5 : 0), who: "dead", coming: n, first: n, on: every(0), from: how.from ?? r.pick(POSTS), sharp: [0.04, 0.1, 0.3, 0.55, 0.7, 0.95][w.below.phase],
    bigs: [], bigCome: bigs, over: 0, ear, heard: false, tried: 0, guards: {}, mates: every(0), inside: 0, killed: 0, guns: n > 16, lure: null, helps: 0, all: false, hidden: false, hurt: [], lost: [], settlers: 0, broke: [], says: [], played: how.played ?? false, done: null,
  };
  placeGuards(w, s);
  return s;
}
export const say = (w: World, s: Siege, says: string, bad = false) => {
  if (s.says.length && s.says[s.says.length - 1].says === says) return;
  s.says.push({ t: w.t, says, bad });
};

/** Half an hour of it. */
export function beat(w: World): Siege {
  const s = w.siege!, r = dice(w), h = w.home, long = s.till - s.t, u = clamp((w.t - s.t) / long, 0, 1), beats = long / 0.5;
  if (s.done) return s;
  if (!s.played) captain(w, s);
  const folk = hands(w), lit = h.lit && h.yard.lamps > 0 && h.stores.charge > 0;

  // --- more of them come in out of the dark
  const sharp = Math.min(1, s.sharp + (s.ear ? 0.22 : 0)); // the one that's listening tells the rest
  const want = (s.ear ? 1.12 : 1) * s.first * (u < 0.35 ? 0.4 + (u / 0.35) * 1.4 : Math.max(0.25, 1.8 - (u - 0.35) * 3.2)) / beats, come = Math.min(s.coming, u > 0.8 ? 0 : whole(r, want * (0.6 + r.next() * 0.8)));
  s.coming -= come;
  const weak = worst(w).post, had = { ...s.on };
  for (let i = 0; i < come; i++) {
    const at = r.weighted(POSTS, POSTS.map((p) => (p === s.from ? 3.2 : 0.55) + (p === "gate" ? 0.5 : 0) + (p === weak ? sharp * 7 : 0) + (p === s.lure ? 6 : 0)));
    if (h.yard.traps && r.chance(Math.min(N.spikes[1], h.yard.traps * N.spikes[0]))) {
      s.killed++;
      if (r.chance(1 / 24)) {
        h.yard.traps--; // there's one of them in it, and it won't come out till somebody sees to it
        w.flags.torn = (w.flags.torn ?? 0) + 1;
      }
      continue;
    }
    s.on[at]++;
  }
  // the clever ones, and the ones somebody's shouting at, move along
  for (const p of POSTS) {
    const to = s.lure && s.lure !== p ? s.lure : sharp > 0.25 && p !== weak ? weak : null;
    if (to && s.on[p] > 0) {
      const go = whole(r, s.on[p] * (s.lure ? 0.4 : sharp * 0.22));
      s.on[p] -= Math.min(go, s.on[p]);
      s.on[to] += Math.min(go, s.on[p] + go);
    }
  }
  if (s.bigCome > 0 && u > 0.1 && u < 0.78 && r.chance(0.28)) {
    const at = s.lure ?? r.weighted(POSTS, POSTS.map((p) => (p === s.from ? 3 : 0.4) + (p === weak ? sharp * 5 : 0)));
    s.bigCome--;
    s.bigs.push({ at, left: r.int(N.bigOneTakes[0], N.bigOneTakes[1]) });
    say(w, s, `There's a big one ${SIDE[at]}. ${r.pick(BIG_ONE)}`, true);
  }
  for (const b of s.bigs) if (s.lure && b.at !== s.lure && r.chance(0.35)) b.at = s.lure;
  if (s.ear && !s.heard && u > 0.16 && folk.some((p) => s.guards[p.id]) && r.chance((lit ? 0.4 : 0.22) + (w.flags.dog ? 0.15 : 0))) {
    s.heard = true;
    say(w, s, `There's one ${OFF[s.ear]} that isn't coming. It's just standing there, with its head on one side.`);
  }
  const most = POSTS.reduce((a, b) => (s.on[b] > s.on[a] ? b : a));
  if (s.on[most] >= 8 && s.on[most] > had[most] + 3) say(w, s, `${cap(roughly(s.on[most]))} of them ${SIDE[most]}.`);

  // --- the watch
  for (const p of folk) {
    const at = s.guards[p.id];
    if (!at) continue;
    p.tired = clamp(p.tired + N.tiredWatch / 26);
    const big = s.bigs.find((b) => b.at === at);
    if (s.on[at] <= 0 && !big) continue;
    const sees = lit ? 1.22 : wears(p, "eyes") ? 1.15 : 0.78, tower = 1 + h.yard.towers * 0.09;
    if (big && (s.on[at] <= 0 || (s.guns && h.stores.rounds >= 1.5))) {
      // it takes rounds; or, with nothing better, a very long time with whatever's to hand
      if (s.guns && h.stores.rounds >= 1.5) {
        big.left -= (0.35 + able(w, p, "senses", "shooting") * 0.1) * sees * tower;
        h.stores.rounds = Math.max(0, h.stores.rounds - 1.5);
        learn(p, "shooting", 0.02);
      } else big.left -= 0.12 + able(w, p, "strength", "fighting") * 0.03;
      if (big.left <= 0) {
        s.bigs.splice(s.bigs.indexOf(big), 1);
        s.killed++;
        say(w, s, `That's the big one down, ${SIDE[at]}. ${p.name} got it.`);
      }
      continue;
    }
    let does = (0.16 + able(w, p, "strength", "fighting") * N.overTheWall) * sees;
    if (s.guns && h.stores.rounds >= 1.5 && (s.on[at] > 2 || skill(w, p, "shooting") > 3)) {
      const shot = (0.5 + able(w, p, "senses", "shooting") * 0.105) * sees * tower;
      if (shot > does) {
        does = shot;
        h.stores.rounds = Math.max(0, h.stores.rounds - 1.5);
        if (r.chance(0.1)) s.coming += 1; // they hear it for miles
        learn(p, "shooting", 0.02);
      }
    } else learn(p, "fighting", 0.015);
    const down = Math.min(s.on[at], whole(r, does));
    s.on[at] -= down;
    s.killed += down;
    // leaning over a wall to hit something isn't safe either
    if (s.on[at] > 3 && !s.guns && r.chance(N.wallHurts * Math.sqrt(s.on[at]))) {
      p.hurt = clamp(p.hurt + 10);
      if (!p.wounds.some((x) => x.what === "cut")) p.wounds.push({ what: "cut", since: w.t });
      if (!s.hurt.includes(p.id)) s.hurt.push(p.id);
      say(w, s, `${p.name} is hurt.`, true);
    }
  }
  for (const p of POSTS) {
    const down = Math.min(s.on[p], whole(r, s.mates[p] * N.settlerFights * (lit ? 1.15 : 0.85) + (s.helps / 5) * 0.55));
    s.on[p] -= down;
    s.killed += down;
  }

  // --- over the top of it
  for (const p of POSTS) if (s.on[p] >= 5 && h.wall[p].health > 0 && r.chance(Math.min(0.5, s.on[p] * N.climbs * (1 + w.below.phase * 0.2)) * (1 - Math.min(0.5, h.yard.towers * 0.12)) * (lit ? 0.75 : 1) * [1, 0.9, 0.7, 0.6][h.wall[p].tier])) {
    s.on[p]--;
    s.inside++;
    s.over++;
    say(w, s, r.pick(OVER).replace("{side}", SIDE[p]), true);
  }
  // --- the wall
  for (const b of [...s.bigs]) {
    const at = h.wall[b.at], was = at.health;
    if (was <= 0) {
      s.bigs.splice(s.bigs.indexOf(b), 1);
      s.inside += 3;
      say(w, s, "The big one's in the yard.", true);
      continue;
    }
    at.health = clamp(was - (N.bigOneHits * [0.8, 1, 1.2][w.hard]) / TIERS[at.tier].strong ** 0.75);
    if (at.health <= 0) {
      at.gaveWay = w.t;
      if (!s.broke.includes(b.at)) s.broke.push(b.at);
      say(w, s, b.at === "gate" ? "It's had the gate off." : `It's gone straight through ${SIDE[b.at].replace("on ", "")}.`, true);
    }
  }
  for (const p of POSTS) {
    const at = h.wall[p], n = s.on[p];
    if (n <= 0) continue;
    if (at.health <= 0) {
      const go = Math.min(n, whole(r, 2 + n * 0.55));
      s.on[p] -= go;
      s.inside += go;
      continue;
    }
    at.health = clamp(at.health - (n ** 0.8 * N.wallWears * [0.8, 1, 1.2][w.hard]) / TIERS[at.tier].strong);
    if (at.health <= 0) {
      at.gaveWay = w.t;
      if (!s.broke.includes(p)) s.broke.push(p);
      say(w, s, p === "gate" ? "The gate's gone." : `They're through ${SIDE[p]}.`, true);
    } else if (at.health < 22 && at.health + n ** 0.8 * N.wallWears >= 22) say(w, s, p === "gate" ? "The gate won't take much more." : `It's going ${SIDE[p]}.`, true);
  }
  if (s.inside > 0) inTheYard(w, s, folk);
  // a hole with nobody in it can be stopped up
  for (const p of POSTS) if (h.wall[p].health <= 0 && s.on[p] < 4 && s.inside <= 0 && folk.length && !s.bigs.some((b) => b.at === p)) {
    h.wall[p].health = h.stores.timber >= 3 ? 18 : 9;
    h.stores.timber = Math.max(0, h.stores.timber - 3);
    say(w, s, `That's the hole stopped up ${SIDE[p]}. With a door, mostly.`);
  }
  const left = sum(POSTS.map((p) => s.on[p])) + s.inside + s.bigs.length;
  if (!s.done && left + s.coming <= 0) s.done = "clear";
  if (!s.done && w.t >= s.till - 1e-6) {
    s.done = "dawn";
    if (s.inside > 0) {
      // whatever's still in the yard has to be got out in daylight
      const f = scuffle(w, hands(w), Math.min(s.inside, 14), { held: 0.4 });
      s.killed += f.killed;
      for (const id of f.lost) die(w, w.people[id], "wall");
      s.inside = 0;
    }
  }
  return s;
}

/** They're in. Everybody who can stand is in the yard now. */
function inTheYard(w: World, s: Siege, folk: Person[]) {
  const r = dice(w), h = w.home, up = folk.filter((p) => !p.dead), shelter = h.taken.filter((t) => !t.post && t.shut > 0).length;
  if (up.length) {
    const f = scuffle(w, up, Math.min(s.inside, up.length * 3), { held: 0.06 + Math.min(0.25, shelter * 0.08), most: 4 });
    s.killed += f.killed;
    s.inside -= f.killed;
    for (const x of f.hurt) if (!s.hurt.includes(x.who)) s.hurt.push(x.who);
    for (const id of f.bitten) if (!s.hurt.includes(id)) s.hurt.push(id);
    for (const id of f.lost) {
      s.lost.push(id);
      die(w, w.people[id], "wall");
      say(w, s, `${w.people[id].name}'s down.`, true);
    }
  }
  if (!s.hidden || !shelter) {
    const taken = Math.min(h.settlers, whole(r, Math.min(s.inside * 0.05, h.settlers * 0.09)));
    h.settlers -= taken;
    s.settlers += taken;
    if (taken) say(w, s, taken > 1 ? "They've got to the beds." : "They've got somebody.", true);
  }
  if (r.chance(0.12) && s.inside > 3) {
    const k = r.pick(["beds", "tanks", "panels", "lamps"] as const);
    if (h.yard[k] > 0) h.yard[k]--;
    h.stores.food *= 0.96;
    h.stores.water *= 0.94;
  }
  const able2 = hands(w).filter((p) => !p.dead).length;
  if (s.inside > 9 + able2 * 3.2 || (able2 === 0 && s.inside > 0)) fell(w, s, shelter);
}
/** The wall's lost for tonight. Some of them get to a door that shuts. */
function fell(w: World, s: Siege, shelter: number) {
  const r = dice(w), h = w.home, safe = shelter ? 0.86 : 0.52;
  s.done = "fell";
  for (const p of athome(w)) if (!r.chance(clamp(safe + (stat(w, p, "speed") - 5) * 0.03 + (hasMark(p, "cockroach") ? 0.3 : 0), 0.1, 0.97))) {
    s.lost.push(p.id);
    die(w, p, "wall");
  }
  const lost = Math.round(h.settlers * (1 - safe) * (0.7 + r.next() * 0.6));
  h.settlers = Math.max(0, h.settlers - lost);
  s.settlers += lost;
  for (const k of ["food", "water", "medicine", "timber"] as const) h.stores[k] *= shelter ? 0.7 : 0.4;
  for (const k of ["beds", "tanks", "panels", "lamps", "traps"] as const) h.yard[k] = Math.floor(h.yard[k] * 0.55);
  mood(w, "The night we lost the yard", -22, 0.6);
  if (!athome(w).length && !ours(w).length && !h.settlers) w.over = { at: w.t, how: "The wall came down, and there was nobody to put it back." };
}

/** The one that's only listening: who'd stand the best chance of hitting it from here, and how good a chance. */
export function farShot(w: World): { who: Person; odds: number } | null {
  const l = hands(w).map((p) => ({ who: p, odds: clamp(able(w, p, "senses", "shooting") * 0.062 - 0.06 + w.home.yard.towers * 0.04 + (wears(p, "eyes") ? 0.14 : 0) - (weatherOf(w, dayOf(w.t)).rain > 0.3 ? 0.08 : 0), 0.06, 0.88) }));
  return l.sort((a, b) => b.odds - a.odds)[0] ?? null;
}
/** Three rounds, and half an hour lying very still. If it goes down, the rest of them stop knowing what they're doing. */
export function shootEar(w: World): boolean {
  const s = w.siege!, r = dice(w), shot = farShot(w);
  if (!s.ear || !shot || w.home.stores.rounds < 3 || w.t - s.tried < 0.45) return false;
  s.tried = w.t;
  w.home.stores.rounds -= 3;
  learn(shot.who, "shooting", 0.12);
  if (!r.chance(shot.odds)) {
    say(w, s, `${shot.who.name} missed the quiet one. It didn't even look round.`);
    return false;
  }
  s.ear = null;
  s.killed++;
  s.sharp = 0;
  s.coming = Math.round(s.coming * 0.35);
  for (const p of POSTS) s.on[p] = Math.ceil(s.on[p] * 0.45);
  w.flags.nextBig = (w.flags.nextBig ?? dayOf(w.t)) + 3;
  w.below.slowed += 2;
  say(w, s, `The quiet one's down. ${shot.who.name} got it. And the rest have stopped. All of them, at once. Half of them are walking off.`);
  discover(w, "listener", shot.who.id);
  return true;
}

/** What whoever's in charge does when it isn't you: sensible things, a little late. */
export function captain(w: World, s: Siege) {
  const on = sum(POSTS.map((p) => s.on[p])), up = Object.keys(s.guards).length;
  if (!s.all && (on > 4 + up * 4 || worst(w).health < 28 || s.inside > 0)) {
    s.all = true;
    say(w, s, "Everyone's up.");
  }
  if (s.inside > 0) s.hidden = true;
  s.guns = w.home.stores.rounds > 6 && (on > 5 || s.bigs.length > 0);
  if (s.ear && s.heard && w.home.stores.rounds >= 12 && (farShot(w)?.odds ?? 0) > 0.4 && dice(w).chance(0.2)) shootEar(w);
  placeGuards(w, s);
}

/** Morning: what's left, and what people make of it. */
export function over(w: World) {
  const s = w.siege!, h = w.home, stood = ours(w).filter((p) => s.guards[p.id]);
  w.siege = null;
  w.dead.town = Math.max(0, w.dead.town - s.killed);
  w.dead.follow = 0;
  h.tally.killed += s.killed;
  if (w.flags.relight) {
    h.lit = true;
    w.flags.relight = 0;
  }
  w.record.nights++;
  if (s.first >= 24 && s.done !== "fell") w.record.held++;
  for (const p of stood) {
    if (s.first >= 24) {
      strainOn(p, 7 + s.lost.length * 5);
      p.last.stood = (p.last.stood ?? 0) + 1;
      if (p.last.stood >= 3) mark(w, p, "steady");
    }
  }
  if (s.first >= 24) together(w, stood, 7, 2);
  if (s.broke.length) mood(w, "They got in", -8);
  else if (s.first >= 24) mood(w, "The wall held", 6);
  if (s.settlers) mood(w, s.settlers > 1 ? `${cap(inWords(s.settlers))} of us gone in a night` : "Losing somebody in the night", -4 - Math.min(14, s.settlers * 1.6), 0.6);
  h.tally.buried += s.settlers;
  if (w.t % 24 < 14) foreman(w);
  const says = morning(w, s), out = s.who === "dead" && s.done !== "fell" ? pickings(w, s.killed) : "";
  w.news.push({ at: w.t, kind: "night", says: out ? `${says} ${out}` : says, who: stood[0]?.id ?? null });
}
/** "A quiet one. Six at the gate, and Bea saw them off." */
export function morning(w: World, s: Siege): string {
  const who = Object.keys(s.guards).map((id) => w.people[id]).filter((p) => p && !p.dead), one = who[0]?.name ?? "Whoever was up", hurt = [...new Set(s.hurt)].map((id) => w.people[id]).filter((p) => p && !p.dead);
  const says: string[] = [];
  if (s.done === "fell") says.push("We lost the yard. We lost the whole night.");
  else if (s.first < 1) says.push("Nothing came. All night.");
  else if (s.killed < 5 && !s.broke.length && s.first < 16) says.push(s.killed ? `A quiet one. ${cap(inWords(s.killed))} came, and ${one} saw to ${s.killed > 1 ? "them" : "it"}.` : `A quiet one. They came, had a look at the wall, and went off again.`);
  else says.push(`${cap(roughly(s.first))} came. ${s.broke.length ? `They got in ${listed(s.broke.map((p) => SIDE[p]))}.` : "The wall held."}`);
  if (hurt.length) says.push(`${called(hurt.slice(0, 4))} ${hurt.length > 1 ? "are" : "is"} hurt.`);
  if (s.settlers) says.push(s.settlers > 1 ? `We're ${inWords(s.settlers)} short this morning.` : "We're one short this morning.");
  const low = worst(w);
  if (low.health < 45 && s.done !== "fell") says.push(low.post === "gate" ? "The gate wants seeing to." : `It wants mending ${SIDE[low.post]}.`);
  return says.join(" ");
}

// ------------------------------------------------------------------------------------------ what tonight will be
/** After dinner: is this the night they come in numbers, and from where? Somebody usually sees it first. */
export function foretell(w: World) {
  const r = dice(w), day = dayOf(w.t), next = w.flags.nextBig ?? N.bigNight[0] + r.int(0, N.bigNight[1] - N.bigNight[0]);
  w.flags.nextBig = next;
  w.flags.tonight = 0;
  if (day < next) return;
  if (w.below.phase === 4) return; // they've been called off
  const goes = w.flags.bigs ?? 0, ph = w.below.phase, n = Math.round((N.bigFirst + goes * N.bigGrows) * (0.8 + r.next() * 0.45) * [0.7, 1, 1.3][w.hard] * (ph === 5 && !w.flags.ended ? 1.25 : 1) * clamp(w.dead.town / w.dead.first + 0.15, 0.2, 1.25));
  w.flags.tonight = n;
  w.flags.from = r.int(0, 4);
  if (w.flags.lowbit) {
    // somebody told them which bit of the wall's the low bit
    w.flags.from = POSTS.indexOf([...POSTS].sort((a, b) => w.home.wall[a].health * TIERS[w.home.wall[a].tier].strong - w.home.wall[b].health * TIERS[w.home.wall[b].tier].strong)[0]);
    w.flags.lowbit = 0;
  }
  w.flags.bigs = goes + 1;
  w.flags.nextBig = day + r.int(N.bigNight[1], N.bigNight[2]);
  const eyes = athome(w).filter((p) => !isChild(w, p)).sort((a, b) => stat(w, b, "senses") - stat(w, a, "senses"))[0];
  put(w, "crowd_seen", { who: { ...(eyes ? { a: eyes.id } : {}), about: roughly(n), side: SIDE[POSTS[w.flags.from]], n: String(n) } });
}
/** The sun's down. */
export function nightfall(w: World) {
  const big = w.flags.tonight ?? 0, n = big ? big + w.dead.follow : crowd(w), from = POSTS[w.flags.from ?? 0];
  w.siege = begin(w, n, { from: big ? from : undefined });
  w.siege.helps = w.flags.helps ?? 0;
  w.flags.helps = 0;
  if (w.flags.gate_open) {
    // somebody said it was only a gate
    w.siege.inside = 2 + dice(w).int(0, 2);
    say(w, w.siege, "They're in the yard. Nothing's broken. The back gate was open.", true);
    w.flags.gate_open = 0;
  }
  w.last.night = w.t;
  if (big >= 20 || n > Math.max(30, (N.crowdFirst + heads(w) * N.crowdEach) * 1.6)) {
    const who = onWall(w).sort((a, b) => stat(w, b, "nerve") - stat(w, a, "nerve"))[0] ?? hands(w)[0];
    if (who) put(w, "bad_night", { who: { a: who.id, about: roughly(n), side: SIDE[w.siege.from] } });
  }
  w.flags.tonight = 0;
}

/** People at the wall in the night, not the dead. `n` of them, from a camp. */
export function raided(w: World, id: string, n: number) {
  const c = w.camps[id], r = dice(w), watch = onWall(w), lit = w.home.lit && w.home.yard.lamps > 0;
  const sees = clamp(0.25 + sum(watch.map((p) => stat(w, p, "senses") + stat(w, p, "nerve") * 0.3)) * 0.03 + settlersWatching(w) * 0.05 + (lit ? 0.18 : 0) + w.home.yard.towers * 0.12 + (w.flags.dog ? 0.14 : 0) + (w.flags.expecting ? 0.6 : 0) - (w.flags.gate_open ? 0.4 : 0) - (w.t - (w.flags[`knowsus:${id}`] ?? -1e9) < 60 * 24 ? 0.16 : 0) - (c.temper === "gang" ? 0.12 : 0), 0.05, 0.97);
  w.flags.expecting = 0;
  c.last.raid = w.t;
  if (r.chance(sees) && watch.length) {
    put(w, "raiders", { camp: id, who: { a: watch.sort((a, b) => stat(w, b, "senses") - stat(w, a, "senses"))[0].id, n: String(n), side: SIDE[worst(w).post] } });
    return;
  }
  const took = steal(w, id, 0.16 + r.next() * 0.16);
  w.flags.robbed = w.t;
  w.last[`robbed:${id}`] = w.t;
  put(w, "robbed", { camp: id, who: { what: took || "a few things", trace: TRACE[c.temper] ?? "Nothing left behind. Not a footprint." } });
}
const TRACE: Record<string, string> = {
  gang: "There's a smell of chlorine on the ladder they left.", guards: "Boot prints. All the same boot.", boats: "There's river weed on the wall.", holdouts: "One of them dropped a glove. Kid leather. It's got initials in it.",
  believers: "They left the bread. They took the books, and left the bread.", machines: "Nothing left behind. Not a footprint.",
};
export function steal(w: World, id: string, share: number): string {
  const s = w.home.stores, c = w.camps[id], took: string[] = [];
  for (const k of ["food", "medicine", "rounds", "charge", "parts", "water"] as const) {
    const n = Math.floor(s[k] * share * (k === "food" || k === "medicine" ? 1.2 : 0.8));
    if (n < 1) continue;
    s[k] -= n;
    c.stores[k] += n;
    if (took.length < 3) took.push(`${n} ${k}`);
  }
  return listed(took);
}
teach({
  /** the worst of the wall takes a knock */
  batter: (w, _, [n]) => {
    const at = w.home.wall[worst(w).post];
    at.health = Math.max(Math.min(at.health, 4), at.health - Number(n));
  },
  /** Drop everything and mend: every pair of hands, till it's dark. */
  ready: (w) => {
    const all = hands(w), go = sum(all.map((p) => 0.5 + able(w, p, "strength", "building") * 0.06)) * 0.5 + w.home.settlers * 0.18;
    let left = go * N.mendDay;
    for (let i = 0; i < 12 && left > 0.5; i++) {
      const at = worst(w), much = Math.min(left, 20, 100 - at.health);
      if (much <= 0) break;
      const wood = Math.min(w.home.stores.timber, (much / N.mendDay) * N.mendTimber);
      w.home.stores.timber -= wood;
      w.home.wall[at.post].health = clamp(at.health + much);
      left -= much;
    }
    for (const p of all) p.tired = clamp(p.tired + 7);
  },
  dark: (w) => {
    w.home.lit = false;
    w.flags.tonight = Math.round((w.flags.tonight ?? 0) * 0.74);
    w.flags.relight = 1;
  },
  callfriends: (w) => {
    for (const c of Object.values(w.camps)) if (!c.gone && c.pacts.some((p) => p.kind === "defence" || p.kind === "together")) {
      const n = Math.min(8, Math.round(c.people * 0.18));
      w.flags.helps = (w.flags.helps ?? 0) + n;
      c.owes -= 1;
      tell(w, "camp", `${cap(c.name)} are sending ${inWords(n)}. They'll be here before dark.`);
    }
  },
  parley: (w, c) => {
    const p = c.from ? w.people[c.from] : null, like = w.camps[c.camp!].reasons.reduce((a, x) => a + x.worth, 0);
    if (p && dice(w).chance(clamp(0.34 + (stat(w, p, "charm") - 5) * 0.06 + like * 0.004, 0.08, 0.85))) {
      w.home.stores.food = Math.max(0, w.home.stores.food - 5);
      w.camps[c.camp!].reasons.push({ why: "You said good evening", worth: 9, fades: 0.2 });
      tell(w, "camp", `${p.name} said good evening. They came down off the ladder. We gave them something to eat and they took the ladder home with them.`, p.id);
    } else tell(w, "camp", `${cap(w.camps[c.camp!].name)} took ${steal(w, c.camp!, 0.2) || "what they could reach"}. ${p?.name ?? "The watch"} was still talking.`, c.from);
  },
  takein: (w, c, [n]) => {
    const much = Number(c.who[n] ?? n);
    w.home.settlers += much;
    w.home.tally.came += much;
  },
  calloff: (w, c) => {
    if (dice(w).chance(0.55)) {
      delete w.flags[`raid:${c.who.them}`];
      if (w.camps[c.who.them]) w.camps[c.who.them].idea = null;
      w.passing = { who: null, camp: c.camp, says: "They've gone to bed, by the look of it.", at: w.t };
    } else w.passing = { who: null, camp: c.camp, says: "They know that we know. They've put their boots on anyway.", at: w.t };
  },
  /** You take charge of it. */
  takewall: (w) => {
    if (w.siege) w.siege.played = true;
  },
  watchit: (w) => {
    if (w.siege) w.siege.played = false;
  },
  allup: (w) => {
    if (w.siege) {
      w.siege.all = true;
      placeGuards(w, w.siege);
    }
  },
  repel: (w, c, [how]) => {
    const camp = w.camps[c.camp!], n = Number(c.who.n ?? 6), all = hands(w).sort((a, b) => fights(w, b) - fights(w, a)).slice(0, 8), r = dice(w), f = battle(w, all, { n, good: GOOD[camp.temper] ?? 2, nerve: 0.45 }, { held: how === "wait" ? 0.75 : 0.5, settlers: Math.floor(w.home.settlers * 0.3) });
    for (const id of f.lost) die(w, w.people[id], "people");
    w.home.settlers = Math.max(0, w.home.settlers - f.settlers);
    camp.people = Math.max(0, camp.people - f.killed);
    camp.reasons.push({ why: "Their dead, at your wall", worth: -8 - f.killed * 3, fades: 0.12 });
    if (f.won) {
      mood(w, "We saw them off", 5);
      tell(w, "camp", `${cap(camp.name)} came for what we've got, and ran. ${f.killed ? `${cap(inWords(f.killed))} of theirs ${f.killed > 1 ? "are" : "is"} still here.` : "Nobody killed. Nobody's sorry about that."}${f.hurt.length ? ` ${called([...new Set(f.hurt.map((x) => x.who))].map((x) => w.people[x]))} got hurt.` : ""}`);
      if (f.killed && r.chance(0.3)) w.home.stores.rounds += 6;
      if (camp.temper !== "machines" && r.chance(how === "wait" ? 0.6 : 0.34)) put(w, "got_one", { camp: camp.id });
    } else tell(w, "camp", `We couldn't keep ${camp.name} out. They took ${steal(w, c.camp!, 0.32) || "what they wanted"}.`);
  },
  letthem: (w, c) => {
    tell(w, "camp", `${cap(w.camps[c.camp!].name)} took ${steal(w, c.camp!, 0.26) || "what they could find"}, and went. Nobody was hurt.`);
    mood(w, "We let them rob us", -9);
  },
});
export const GOOD: Record<string, number> = { guards: 5.5, gang: 4, holdouts: 3, boats: 3, believers: 2, machines: 7, rest: 2 };
