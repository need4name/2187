// Groups that are out: how long it'll take them, what goes wrong on the road, what they do when they get there, and
// what they bring back. When a group is being walked for real on the map, only its steps are left to the street; what
// happens to it is decided here either way.
import said from "../content/world/said.json";
import { R } from "../street/rules";
import { coldDead, dayOf, isDark, lying, outIn, weatherOf } from "./calendar";
import { draw, put } from "./calls";
import { GROUNDS, KINDS, N, OUTSIDE, PLACE, PLACES, kindOf } from "./content";
import { clamp, dice, inTurn, newId, sum } from "./dice";
import { scuffle, type Fight } from "./fights";
import { addStores, capacity, noStores, taking, weigh } from "./home";
import { apart, onRing } from "./land";
import { keyFor } from "./keys";
import { die, firstOfIt, tell } from "./lives";
import { inTheHeat, offOne, ON_THEM } from "./metal";
import { able, against, canGo, hasMark, isMachine, learn, makeImplant, skill, stat, strainOn } from "./people";
import { best, canCarry, partyPeople, quiet, searchPlace, wakes, whereIs, type Search } from "./places";
import { holds, teach } from "./script";
import { whereTheySaid } from "./mornings";
import { discover } from "./story";
import { together } from "./ties";
import { GOODS, type Call, type For, type Good, type How, type Lent, type Party, type Person, type Stores, type Trouble, type World } from "./types";
import { amounts, called, cap, capitals, inWords, isAre, itThey, likely, listed, roughly } from "./words";

export interface Going {
  people: string[];
  to: Party["to"];
  why: For;
  how: How;
  trouble: Trouble;
  with?: Stores | null;
  friend?: Lent | null;
}

/** How fast a group goes, against an ordinary walk. The slowest of them sets it. */
export const paceOf = (w: World, people: Person[], how: How) => ({ quietly: 0.68, "as usual": 1, "for everything": 1.04 })[how] * clamp(0.8 + Math.min(...people.map((p) => stat(w, p, "speed"))) * 0.036, 0.72, 1.16);
/** Hours to get somewhere, setting off at some hour: slower in the dark. */
export function hoursTo(w: World, far: number, people: Person[], how: How, from = w.t): number {
  const fast = N.walkHour * paceOf(w, people, how), eyes = people.some((p) => p.implants.some((i) => i.kind === "eyes"));
  let left = far, t = from;
  for (let i = 0; i < 200; i++) {
    const v = isDark(t) && !eyes ? fast / N.nightSlower : fast;
    if (left <= v * 0.25) return t - from + left / v;
    left -= v * 0.25;
    t += 0.25;
  }
  return t - from;
}
/** How far somewhere is from the gate, on foot. */
export function wayTo(w: World, to: Party["to"]): number {
  const moved = apart(w.home.gate, FIRST_GATE), base = to.kind === "place" ? PLACE[to.id].far : to.kind === "camp" ? OUTSIDE[to.id].far : apart(w.home.gate, to.at) * 1.32;
  return Math.max(16, base + (to.kind === "spot" ? 0 : moved * 0.5 * Math.sign(apart(w.home.gate, to.at) - apart(FIRST_GATE, to.at))));
}
export const FIRST_GATE: [number, number] = [2175, 9132];
export const standAt = (to: { kind: Party["to"]["kind"]; id: string; at: [number, number] }) => (to.kind === "place" ? PLACE[to.id].stand : to.kind === "camp" ? OUTSIDE[to.id].stand : to.at);

const stays = (w: World, g: Going, people: Person[]) => (g.why === "look" ? 0.6 : g.why === "talk" ? 1.2 : g.why === "listen" ? 2.6 : g.why === "trade" ? 1.4 : g.to.kind === "place" ? 0.4 + canCarry(w, people) / N.goodsHour / Math.max(1, people.length * 0.45) : 1);
/** What sending them would mean, before you do. */
export function reckon(w: World, g: Going): { there: number; back: number; stay: number; due: number; dark: boolean; carry: number; wake: number; stop: string | null } {
  const mine = g.people.map((id) => w.people[id]).filter(Boolean), stop = !mine.length ? "nobody's going" : mine.find((p) => !canGo(w, p)) ? `${mine.find((p) => !canGo(w, p))!.name} isn't fit to go` : null, people = g.friend ? [...mine, w.people[g.friend.who]] : mine;
  if (!mine.length) return { there: 0, back: 0, stay: 0, due: w.t, dark: false, carry: 0, wake: 0, stop };
  const far = wayTo(w, g.to), there = hoursTo(w, far, people, g.how), stay = stays(w, g, people), back = hoursTo(w, far, people, g.how, w.t + there + stay), due = w.t + there + stay + back;
  let dark = false;
  for (let t = w.t; t < due; t += 0.5) if (isDark(t)) dark = true;
  return { there, back, stay, due, dark, carry: canCarry(w, people), wake: g.to.kind === "place" ? wakes(w, g.to.id, people, g.how) : 0, stop };
}

export function send(w: World, g: Going): Party | null {
  const r = reckon(w, g);
  if (r.stop) return null;
  if (g.people.includes(w.passing?.who ?? "")) w.passing = null;
  const all = g.friend ? [...g.people, g.friend.who] : g.people.slice();
  const p: Party = {
    id: newId(w, "g"), people: all.slice(), all, ...(g.friend ? { friend: { ...g.friend } } : {}), to: { ...g.to, at: standAt(g.to) }, why: g.why, how: g.how, trouble: g.trouble, left: w.t, due: r.due, state: "out", since: w.t, far: r.there, got: noStores(), keys: [], implants: [], papers: [],
    with: g.with ?? null, stay: r.stay, street: false, orders: null, behind: 0, late: false,
  };
  for (const id of all) {
    w.people[id].out = p.id;
    w.people[id].last.out = w.t;
  }
  if (g.with) for (const k of GOODS) if (g.with[k]) w.home.stores[k] = Math.max(0, w.home.stores[k] - g.with[k]);
  w.parties.push(p);
  return p;
}

// ------------------------------------------------------------------------------------------ on the road
const waiting = (w: World, g: Party) => w.calls.some((c) => c.who.party === g.id);
/** How likely an hour on the road is to go wrong. */
export function roadRisk(w: World, g: Party, people: Person[]): number {
  const dark = isDark(w.t), crowd = clamp(w.dead.town / w.dead.first, 0.15, 1.6), out = dark ? 1 : N.roadDay + coldDead(weatherOf(w, dayOf(w.t)).heat) * 0.55 + N.roadSun * R.kinds.many(dayOf(w.t), w.below.phase), loud = g.to.kind === "place" ? w.places[g.to.id].loud / 100 : 0;
  // rain covers a noise, and in the worst of the heat there's nothing out there but you
  const heat = weatherOf(w, dayOf(w.t)).heat, cover = (0.3 + 0.7 * outIn(w, w.t).heard) * (!dark && heat >= 30 ? 0.6 : 1);
  return N.road * out * crowd * cover * (1 + loud) * Math.exp(-(quiet(w, people, g.how) - 2) * 0.17) * (g.state === "back" ? 1 + weigh(g.got) / 90 : 1);
}

export function partiesGo(w: World, h: number) {
  const r = dice(w);
  for (const g of w.parties.slice()) {
    const people = partyPeople(w, g);
    if (!people.length) {
      if (g.friend && w.t >= g.due) partWays.alone(w, g);
      else if (w.t > g.due + 2) nobodyBack(w, g);
      continue;
    }
    if (w.t > g.due + 1.5 && !g.late) g.late = true;
    if (waiting(w, g)) continue;
    if (g.holds) {
      // sat on somebody's stairs with the door shut: the rest of the way's still to come
      if (w.t < g.holds) {
        g.since += h;
        g.due += h;
        continue;
      }
      delete g.holds;
    }
    inTheHeat(w, g, h);
    if (g.street || waiting(w, g)) continue;
    if (g.state === "there") {
      if (w.t >= g.since + g.stay) turnBack(w, g);
      continue;
    }
    if (r.chance(roadRisk(w, g, people) * h)) {
      const n = Math.max(1, Math.round(r.next() ** 2 * (isDark(w.t) ? 13 : 7) + 0.6));
      meet(w, g, n, r.chance(0.35 + (hasMark(people[0], "cockroach") ? -0.15 : 0)));
      if (waiting(w, g) || !partyPeople(w, g).length) continue;
    } else if (r.chance(0.05 * h) && g.trouble === "call" && w.t - (w.last.road ?? -99) > 20) {
      w.last.road = w.t;
      if (put_street(w, g)) continue;
    }
    if (w.t >= g.since + g.far) {
      if (g.state === "out") arrive(w, g);
      else home(w, g);
    }
  }
}
const put_street = (w: World, g: Party) => draw(w, "street", { party: g.id });

export function turnBack(w: World, g: Party) {
  const people = partyPeople(w, g);
  delete g.holds;
  if (!people.length || g.state === "back") return;
  const done = g.state === "out" ? clamp((w.t - g.since) / Math.max(0.1, g.far), 0.05, 1) : 1;
  g.state = "back";
  g.turned = done;
  g.since = w.t;
  g.far = hoursTo(w, wayTo(w, g.to) * done, people, g.how) * (people.some((p) => p.hurt > 65) ? 1.3 : 1);
  g.orders = "home";
}
/** Some of the dead have noticed them (`sure`: they're nearly on them). Ask, or let them see to it. */
export function meet(w: World, g: Party, n: number, sure: boolean) {
  const people = partyPeople(w, g), lead = people[0];
  // told to go quietly, and good at it: they go to ground without asking, and you only hear if it doesn't work
  if (!sure && g.how === "quietly" && hideOdds(w, people) >= 0.7) {
    if (dice(w).chance(hideOdds(w, people))) return;
    sure = true;
  }
  if (g.trouble === "call" && put(w, sure ? "caught" : "followed", { party: g.id, where: placeName(g), who: { a: lead.id, n: String(n), ...roadOdds(w, g, n) } })) return;
  if (!sure && dice(w).chance(hideOdds(w, people))) return;
  if (g.trouble === "home" || n > people.length * 1.5) runFor(w, g, n);
  else stand(w, g, n);
}
const placeName = (g: Party) => `{a}, ${g.state === "back" ? "on the way home" : "on the road"}`;
export const hideOdds = (w: World, people: Person[]) => clamp(0.42 + quiet(w, people, "quietly") * 0.045, 0.2, 0.95);
export const runOdds = (w: World, people: Person[], n: number) => clamp(0.66 + (Math.min(...people.map((p) => stat(w, p, "speed"))) - 5) * 0.07 - n * 0.018 + (hasMark(people[0], "cockroach") ? 0.12 : 0), 0.12, 0.95);
/** How a fight would probably go: about 1 is even. */
export const match = (w: World, people: Person[], n: number) => (sum(people.map((p) => 0.5 + Math.max(able(w, p, "strength", "fighting"), w.home.stores.rounds > 4 ? able(w, p, "senses", "shooting") : 0) * 0.17)) * 1.25) / Math.max(1, n);
const fightWords = (m: number) => (m > 2 ? "they'd manage that" : m > 1.2 ? "they'd probably manage" : m > 0.75 ? "somebody would get hurt" : m > 0.45 ? "somebody might not come back" : "they'd be eaten");
export const roadOdds = (w: World, g: Party, n: number) => {
  const people = partyPeople(w, g);
  // `stands`: whether most people would stay and see to it
  return { hides: likely(hideOdds(w, people)), runs: likely(runOdds(w, people, n)), fights: fightWords(match(w, people, n)), stands: match(w, people, n) > 1.2 ? "1" : "0", em: n === 1 ? "it" : "them" };
};

/** What a fight did to them, and to the town's dead. */
export function after(w: World, g: Party, f: Fight, where = "outside") {
  w.dead.town = Math.max(0, w.dead.town - f.killed);
  w.home.tally.killed += f.killed;
  // whoever you're walking with, src/game/foot.ts knows just which of them it was
  if (!g.street) for (let k = 0; k < f.killed; k++) {
    const i = offOne(w);
    if (i) g.implants.push(i);
  }
  if (g.to.kind === "place") w.places[g.to.id].loud = clamp(w.places[g.to.id].loud + f.noise * 0.4);
  for (const id of f.lost) die(w, w.people[id], where);
  const left = partyPeople(w, g);
  if (f.lost.length && left.length) {
    // what they were carrying went with them
    const share = left.length / (left.length + f.lost.length);
    for (const k of GOODS) g.got[k] = Math.floor(g.got[k] * share);
  }
  return left;
}
/** They stand and fight. False when there were too many, and they had to run for it after all. */
export function stand(w: World, g: Party, n: number): boolean {
  const people = partyPeople(w, g), f = scuffle(w, people, n, { held: 0.1 });
  for (const p of people) if (!p.dead) against(p, { brave: 1 }, 3);
  after(w, g, f);
  if (f.left > 0) runFor(w, g, f.left);
  else if (partyPeople(w, g).some((p) => p.hurt > 60)) turnBack(w, g);
  return f.left <= 0;
}
export function runFor(w: World, g: Party, n: number) {
  const people = partyPeople(w, g);
  if (!people.length) return;
  const r = dice(w);
  if (!r.chance(runOdds(w, people, n))) {
    const f = scuffle(w, people, Math.max(1, Math.round(n * (0.3 + r.next() * 0.5))), { run: true });
    after(w, g, f);
  }
  const left = partyPeople(w, g);
  if (!left.length) return;
  for (const k of GOODS) if (k !== "medicine") g.got[k] = Math.floor(g.got[k] * (0.6 + r.next() * 0.35));
  for (const p of left) p.tired = clamp(p.tired + 9);
  g.behind += r.chance(0.4) ? Math.round(n * 0.6) : 0;
  turnBack(w, g);
  g.orders = "run";
}
function nobodyBack(w: World, g: Party) {
  w.parties.splice(w.parties.indexOf(g), 1);
  const l = (g.all ?? []).map((id) => w.people[id]).filter(Boolean);
  tell(w, "death", `${l.length ? `${called(l)} ${l.length > 1 ? "haven't" : "hasn't"}` : "Nobody's"} come back from ${nameTo(w, g.to)}. We'll leave a lamp in the gate anyway.`);
}
export const nameTo = (w: World, to: Party["to"]) => (to.kind === "place" ? PLACE[to.id].called : to.kind === "camp" ? (w.camps[to.id]?.name ?? GROUNDS[to.id].name) : to.id || "out there");

// ------------------------------------------------------------------------------------------ getting there
/** What they can hear from the doorstep, and how sure they are. */
export function listen(w: World, g: Party): number {
  const p = w.places[g.to.id], people = partyPeople(w, g), ears = best(people, (x) => stat(w, x, "senses") + skill(w, x, "scouting") * 0.6), off = clamp(0.75 - (stat(w, ears, "senses") + skill(w, ears, "scouting")) * 0.05, 0.05, 0.6);
  const n = p.asleep ? Math.max(p.asleep < 3 && dice(w).chance(off) ? 0 : 1, Math.round(p.asleep * (1 + (dice(w).next() * 2 - 1) * off))) : 0;
  p.heard = n;
  p.known = Math.max(p.known, 1) as 1;
  return n;
}
/** `walked`: you're stood there with them, so they always ask. */
export function arrive(w: World, g: Party, walked = false) {
  g.state = "there";
  g.since = w.t;
  see(w, g);
  if (g.to.kind === "camp") return atCamp.go(w, g);
  if (g.to.kind === "spot") return lookRound(w, g);
  const key = w.places[g.to.id].asleep < 4 && w.last[`slot:${g.to.id}`] !== w.t ? keyFor(w, g.to.id) : null;
  if (key) {
    w.last[`slot:${g.to.id}`] = w.t;
    if (put(w, `slot_${key.opens}`, { party: g.id, where: `{a}, at ${PLACE[g.to.id].called}`, who: { a: g.people[0], place: PLACE[g.to.id].called } })) return;
  }
  if (g.why === "look") {
    const n = listen(w, g), p = w.places[g.to.id];
    w.flags[`scouted:${g.to.id}`] = 1; // they've been all round it, and looked in at the windows
    tell(w, "found", `${w.people[g.people[0]].name}, from ${whereIs(g.to.id)}: ${n ? `${roughly(n)} asleep in there, I'd say.` : "can't hear a thing in there."}${p.loud > 40 ? " The street's all stirred up." : ""}`, g.people[0]);
    return;
  }
  const knew = w.places[g.to.id].heard, n = listen(w, g), p = w.places[g.to.id], people = partyPeople(w, g);
  if (p.known === 3 && g.why !== "clear" && g.why !== "take") {
    if (put(w, "empty", { party: g.id, where: `{a}, at ${PLACE[g.to.id].called}`, who: { a: g.people[0], place: PLACE[g.to.id].called } })) return;
    return turnBack(w, g);
  }
  // they only ask when there's something to ask about
  const q = wakes(w, g.to.id, people, g.how);
  const news = knew == null || n > knew * 1.4 + 2; // you knew there were a dozen in there when you sent them
  if (walked || (g.trouble === "call" && ((news && (n > 5 || q > 0.3)) || (KINDS[PLACE[g.to.id].kind].watched && !p.been)))) {
    if (put(w, n ? "door" : "door_quiet", { party: g.id, where: `{a}, at ${PLACE[g.to.id].called}`, who: { a: g.people[0], n: String(n), about: roughly(n), place: PLACE[g.to.id].called, sleeps: q < 0.1 ? "they'd sleep through it" : q < 0.22 ? "they'd probably sleep through it" : q < 0.42 ? "something might wake" : "something would wake", clears: fightWords(match(w, people, Math.min(n, people.length + 2)) * (n > 25 ? 0.4 : n > 12 ? 0.7 : 1)) } })) return;
  }
  if (g.trouble === "home" && n > people.length * 5) return turnBack(w, g);
  goIn(w, g, g.how);
}
/** They do whatever they came to do. */
export function goIn(w: World, g: Party, how: How) {
  const people = partyPeople(w, g);
  if (!people.length) return;
  const s = searchPlace(w, g.to.id, people, g.why === "take" ? "clear" : g.why, how);
  cameOut(w, g, s);
}
/** What happened in there, however it was settled: by itself, or by you, step by step. */
export function cameOut(w: World, g: Party, s: Search) {
  g.since = w.t;
  g.stay = s.hours;
  addStores(g.got, s.got);
  g.keys.push(...s.keys);
  g.implants.push(...s.implants);
  g.papers.push(...s.papers);
  if (s.fight) {
    w.home.tally.killed += s.fight.killed;
    for (const id of s.fight.lost) die(w, w.people[id], "outside");
    // whatever was fitted to the dead ones they put down
    const r = dice(w);
    for (let i = 0; i < s.fight.killed; i++) if (r.chance(0.035)) g.implants.push(makeImplant(r, r.pick(ON_THEM), r.weighted([0, 1, 2], [6, 3, 0.6]) as 0 | 1 | 2, "taken"));
  }
  const left = partyPeople(w, g);
  if (!left.length) return;
  if (s.shut) {
    if (g.trouble === "call" && put(w, "shut", { party: g.id, where: `{a}, at ${PLACE[g.to.id].called}`, who: { a: left[0].id, place: PLACE[g.to.id].called } })) return;
    return turnBack(w, g);
  }
  if (whereTheySaid(w, g, s)) return;
  if (s.left && s.fight && s.fight.left > 0) {
    if (g.trouble === "call" && s.fight.left > 1 && put(w, "woken", { party: g.id, where: `{a}, at ${PLACE[g.to.id].called}`, who: { a: left[0].id, n: String(s.fight.left), about: roughly(s.fight.left), ...roadOdds(w, g, s.fight.left) } })) return;
    runFor(w, g, s.fight.left);
    return;
  }
  if (g.why === "take" || g.why === "clear") {
    const p = w.places[g.to.id];
    if (p.asleep === 0) {
      tell(w, "found", `${cap(whereIs(g.to.id))} ${isAre(PLACE[g.to.id].called)} empty. ${left[0].name} walked every room.`, left[0].id);
      if (g.why === "take" && !w.home.taken.some((t) => t.id === g.to.id)) keep(w, g.to.id);
    }
  }
  if (left.some((p) => p.hurt > 70)) turnBack(w, g);
}
/** It's yours: somewhere to leave people, and somewhere to run to. */
export function keep(w: World, id: string) {
  w.places[id].mine = true;
  w.places[id].asleep = 0;
  w.home.taken.push(taking(w, id));
  tell(w, "home", `We're keeping ${PLACE[id].called}. ${itThey(PLACE[id].called)}'ll want people in ${isAre(PLACE[id].called) === "are" ? "them" : "it"}.`);
}
/** Going somewhere, you see what's on the way. */
export function see(w: World, g: Party) {
  const [x, y] = standAt(g.to), [hx, hy] = w.home.gate;
  for (const p of PLACES) if (!w.places[p.id].known) {
    const u = clamp(((p.stand[0] - hx) * (x - hx) + (p.stand[1] - hy) * (y - hy)) / Math.max(1, (x - hx) ** 2 + (y - hy) ** 2), 0, 1);
    if (Math.hypot(p.stand[0] - hx - (x - hx) * u, p.stand[1] - hy - (y - hy) * u) < (g.why === "look" ? 340 : 170)) w.places[p.id].known = 1;
  }
  for (const c of Object.values(w.camps)) if (!c.met && !c.gone) {
    const s = GROUNDS[c.id].middle, u = clamp(((s[0] - hx) * (x - hx) + (s[1] - hy) * (y - hy)) / Math.max(1, (x - hx) ** 2 + (y - hy) ** 2), 0, 1), d = Math.hypot(s[0] - hx - (x - hx) * u, s[1] - hy - (y - hy) * u);
    if (d < (g.why === "look" ? 620 : 330)) smoke(w, c.id, g.people[0]);
  }
}
export function smoke(w: World, id: string, who: string | null) {
  const c = w.camps[id];
  if (c.met || c.gone) return;
  c.met = 1;
  c.since = w.t;
  tell(w, "camp", GROUNDS[id].smoke, who);
}
function lookRound(w: World, g: Party) {
  const near = PLACES.filter((p) => apart(p.stand, g.to.at) < 420), unknown = near.filter((p) => w.places[p.id].known < 2);
  for (const p of near) w.places[p.id].known = Math.max(1, w.places[p.id].known) as 1;
  const lead = w.people[g.people[0]];
  learn(lead, "scouting", 0.25);
  if (g.why !== "look") return houses(w, g);
  tell(w, "found", unknown.length ? `${lead.name} has had a look round. There's ${listed(unknown.slice(0, 3).map((p) => p.called))}${unknown.length > 3 ? ", and more" : ""}.` : `${lead.name} has had a look round. Houses. Just houses.`, lead.id);
}
/** Through the houses on a street, one kitchen after another. There's never much, and there's less every time. */
function houses(w: World, g: Party) {
  const r = dice(w), people = partyPeople(w, g), street = g.to.id || "that way", k = `houses:${street}`, been = w.flags[k] ?? 0, lead = people[0];
  w.flags[k] = been + 1;
  const n = r.next() * (3.2 + been * 0.4) * (g.how === "quietly" ? 0.6 : 1), f = r.chance(0.34) ? scuffle(w, people, Math.max(1, Math.round(n)), { held: 0.3 }) : null;
  if (f) after(w, g, f);
  const left = partyPeople(w, g);
  if (!left.length) return;
  const handy = 0.7 + Math.max(...left.map((p) => skill(w, p, "scavenging"))) * 0.07, much = Math.min(canCarry(w, left) * 0.8, 15 * handy * 0.74 ** been * (0.6 + r.next() * 0.8)) * (f && f.left > 0 ? 0.4 : 1);
  const want = (GOODS as readonly string[]).includes(g.why) ? (g.why as Good) : null, share: Partial<Record<Good, number>> = { food: 0.42, water: 0.08, timber: 0.2, parts: 0.14, medicine: 0.018, charge: 0.05, rounds: 0.03 };
  // a bathroom cabinet has got a few pills in it, if that: medicine is at the chemist's
  if (want && want !== "rounds") share[want] = (share[want] ?? 0) + (want === "medicine" ? 0.05 : 0.3);
  const all = sum(Object.values(share) as number[]);
  for (const [x, u] of Object.entries(share)) g.got[x as Good] += Math.floor((much * u!) / all / N.heavy[x as Good] * (0.6 + r.next() * 0.8));
  for (const p of left) learn(p, "scavenging", 0.08);
  g.stay = 0.8 + much / N.goodsHour / Math.max(1, left.length * 0.45);
  if (f && f.left > 1) runFor(w, g, f.left);
  else if (been > 2) tell(w, "found", `${lead.name} says ${street} is about done. Drawers out, cupboards open. Mostly by us.`, lead.id);
}
/** Filled in by camps.ts, which knows what to do at somebody else's gate. */
export const atCamp: { go: (w: World, g: Party) => void } = { go: (w, g) => turnBack(w, g) };

// ------------------------------------------------------------------------------------------ and home again
/** Filled in by bell.ts, which knows what to do when there's a crowd between them and the gate. False if nobody got in. */
export const atGate: { go: (w: World, g: Party) => boolean } = { go: () => true };
/** Somebody of another camp's who came along: what they take, and what's said, before they go home. Put in by lent.ts. */
export const partWays: { go: (w: World, g: Party) => void; alone: (w: World, g: Party) => void } = { go: () => {}, alone: () => {} };
export function home(w: World, g: Party) {
  if (!atGate.go(w, g)) return;
  if (g.friend) partWays.go(w, g);
  const people = partyPeople(w, g), h = w.t - g.left, before = w.news.length, s = w.home.stores, cap2 = capacity(w);
  w.parties.splice(w.parties.indexOf(g), 1);
  if (people.some((p) => p.id === w.passing?.who)) w.passing = null; // what's said on the road is said on the road
  if (g.with) addStores(s, g.with);
  addStores(s, g.got);
  const over: Partial<Record<Good, number>> = {};
  for (const k of ["food", "water"] as const) if (s[k] > cap2[k] * 1.15) {
    over[k] = s[k] - cap2[k] * 1.15;
    s[k] = cap2[k] * 1.15;
  }
  w.home.keys.push(...g.keys);
  w.home.implants.push(...g.implants);
  w.dead.follow += g.behind;
  if (lying(w, dayOf(w.t))) w.flags.tracks = w.t; // anybody can see the way they came
  for (const p of people) {
    p.out = null;
    p.last.home = w.t;
    p.tired = clamp(p.tired + N.tiredTrip * h * (g.how === "for everything" ? 1.25 : 1) * outIn(w, g.left).tires);
    learn(p, "scouting", 0.04 * h);
    if (!p.set) p.job = "rest";
    strainOn(p, 1 + (isDark(w.t) ? 1 : 0));
  }
  together(w, people, h, 1.5);
  const got = [amounts(g.got), g.keys.length ? (g.keys.length > 1 ? `${inWords(g.keys.length)} keys` : "a key") : "", g.implants.length ? (g.implants.length > 1 ? `${inWords(g.implants.length)} implants` : "an implant") : ""].filter(Boolean);
  const hurt = people.filter((p) => p.hurt > 24), bad = people.filter((p) => p.bite && !p.bite.gone && p.bite.known && p.bite.at > g.left);
  const from = (g.why === "talk" || g.why === "listen") && GROUNDS[g.to.id] ? ` from ${w.camps[g.to.id]?.name ?? GROUNDS[g.to.id].name}` : (g.why === "clear" || g.why === "take") && PLACE[g.to.id] ? ` from ${PLACE[g.to.id].called}` : "";
  const says = [`${called(people)} ${people.length > 1 ? "are" : "is"} back${from}${got.length ? ` with ${listed(got)}` : g.why === "look" || g.why === "talk" || g.why === "listen" || g.why === "clear" || g.why === "take" ? "" : ", with nothing"}.`];
  const given = g.got.medicine >= 1 ? firstOfIt(w) : "";
  if (given) says.push(given);
  if (over.food || over.water) says.push(`There's nowhere to put it all.`);
  if (hurt.length) says.push(`${called(hurt)} ${hurt.length > 1 ? "are" : "is"} hurt.`);
  if (bad.length) says.push(`${called(bad)} ${bad.length > 1 ? "have" : "has"} been bitten.`);
  if (g.behind > 4) says.push("They weren't followed home alone.");
  w.news.splice(before, 0, { at: w.t, kind: "in", says: says.join(" "), who: people[0]?.id ?? null });
  for (const x of g.papers) discover(w, x, people[0]?.id ?? null);
  w.record.raids++;
}

// ------------------------------------------------------------------------------------------ what you tell them
const of = (w: World, c: Call) => w.parties.find((g) => g.id === c.who.party);
/** How many ordinary ones they're up against: a big one counts for more. */
const facing = (c: Call) => Number(c.who.m ?? c.who.n ?? 1);
const asTheyWere = (w: World, g: Party) => partyPeople(w, g).map((p) => ({ p, hurt: p.hurt }));
/** It was you who said what to do, so whoever's leading (or `who` did it) says how it went. */
function went(w: World, how: "hid" | "stood" | "ran" | "ran_dropped" | "hurried" | "drew" | "gutter", was: ReturnType<typeof asTheyWere>, who?: Person, n = 2) {
  const left = was.filter((x) => !x.p.dead).map((x) => x.p), lost = was.find((x) => x.p.dead)?.p, lead = who && !who.dead ? who : left[0];
  if (!lead) return; // there's nobody to say
  const hurt = was.filter((x) => !x.p.dead && x.p.hurt > x.hurt + 8).map((x) => x.p), b = lost ?? hurt.find((p) => p !== lead) ?? hurt[0];
  const l = lost ? "road_lost" : how === "gutter" || !b ? (n === 1 && (how === "stood" || how === "ran" || how === "drew") ? (`road_${how}_one` as const) : (`road_${how}` as const)) : b === lead ? "road_hurt_me" : "road_hurt";
  w.passing = { who: lead.id, camp: null, says: inTurn(w, l, said[l]).replaceAll("{b}", b?.name ?? ""), at: w.t, ...(lost ? { bad: "lost" as const } : b ? { bad: "hurt" as const } : {}) };
}
teach({
  hide: (w, c) => {
    const g = of(w, c), n = Number(c.who.n ?? 1);
    if (!g) return;
    const people = partyPeople(w, g);
    g.orders = "hide";
    g.since += 0.4;
    if (dice(w).chance(hideOdds(w, people))) went(w, "hid", asTheyWere(w, g));
    else put(w, "caught", { party: g.id, where: placeName(g), who: { a: people[0].id, n: String(n), ...roadOdds(w, g, n) } });
  },
  hurry: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    const people = partyPeople(w, g), n = Number(c.who.n ?? 1);
    for (const p of people) p.tired = clamp(p.tired + 6);
    g.orders = "on";
    if (dice(w).chance(runOdds(w, people, n))) {
      g.behind += Math.round(n * 0.3);
      went(w, "hurried", asTheyWere(w, g));
    }
    else put(w, "caught", { party: g.id, where: placeName(g), who: { a: people[0].id, n: String(n), ...roadOdds(w, g, n) } });
  },
  fight: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    g.orders = "on";
    const was = asTheyWere(w, g), had = weigh(g.got);
    went(w, stand(w, g, facing(c)) ? "stood" : weigh(g.got) < had ? "ran_dropped" : "ran", was, undefined, Number(c.who.n ?? 2));
  },
  run: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    const was = asTheyWere(w, g), had = weigh(g.got);
    runFor(w, g, facing(c));
    went(w, weigh(g.got) < had ? "ran_dropped" : "ran", was, undefined, Number(c.who.n ?? 2));
  },
  /** One of them makes a noise and goes the other way, so the rest can walk. */
  drawoff: (w, c) => {
    const g = of(w, c), n = facing(c);
    if (!g) return;
    const people = partyPeople(w, g), p = best(people, (x) => (isMachine(x) ? -99 : stat(w, x, "speed") + x.nature.brave)), r = dice(w), was = asTheyWere(w, g);
    against(p, { brave: 2, kind: 1 }, 4);
    learn(p, "scouting", 0.3);
    if (r.chance(clamp(runOdds(w, [p], n) + 0.12, 0.1, 0.95))) {
      for (const q of people) if (q.id !== p.id) q.loyal = clamp(q.loyal + 3);
    } else after(w, g, scuffle(w, [p], Math.max(1, Math.round(n * 0.7)), { run: true }));
    went(w, "drew", was, p, Number(c.who.n ?? 2));
    g.orders = "on";
  },
  gohome: (w, c) => {
    const g = of(w, c);
    if (g) turnBack(w, g);
  },
  goon: (w, c) => {
    const g = of(w, c);
    if (g) g.orders = "on";
  },
  goin: (w, c, a) => {
    const g = of(w, c);
    if (g) goIn(w, g, (a.join(" ") || g.how) as How);
  },
  /** Somebody up a drainpipe and in at the top, or a shoulder to the door. */
  otherway: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    const p = best(partyPeople(w, g), (x) => able(w, x, "hands", "climbing"));
    learn(p, "climbing", 0.35);
    if (dice(w).chance(clamp(0.4 + able(w, p, "hands", "climbing") * 0.05, 0.1, 0.95))) {
      w.places[g.to.id].open = true;
      goIn(w, g, "quietly");
    } else {
      p.hurt = clamp(p.hurt + 12);
      if (!p.wounds.some((x) => x.what === "ankle")) p.wounds.push({ what: "ankle", since: w.t });
      went(w, "gutter", asTheyWere(w, g), p);
      turnBack(w, g);
    }
  },
  force: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    w.places[g.to.id].open = true;
    w.places[g.to.id].loud = clamp(w.places[g.to.id].loud + 40);
    goIn(w, g, "for everything");
  },
  /** Somewhere else of the same sort, if they know of one. */
  nextplace: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    const k = kindOf(g.to.id), here = standAt(g.to), l = PLACES.filter((p) => p.id !== g.to.id && w.places[p.id].known > 0 && w.places[p.id].known < 3 && KINDS[p.kind].gives.some((x) => (g.why in w.home.stores ? x === g.why : k.gives.includes(x)))).sort((a, b) => apart(a.stand, here) - apart(b.stand, here));
    if (!l.length || apart(l[0].stand, here) > 1300) {
      w.passing = { who: g.people.find((id) => !w.people[id]?.dead) ?? null, camp: null, says: inTurn(w, "road_nowhere", said.road_nowhere), at: w.t };
      return turnBack(w, g);
    }
    const far = apart(l[0].stand, here) * 1.3;
    g.to = { kind: "place", id: l[0].id, at: l[0].stand };
    g.state = "out";
    g.since = w.t;
    g.far = hoursTo(w, far, partyPeople(w, g), g.how);
    g.due = w.t + g.far + g.stay + hoursTo(w, l[0].far, partyPeople(w, g), g.how);
    g.orders = "on";
    w.passing = { who: g.people[0], camp: null, says: capitals(inTurn(w, "road_next", said.road_next).replace("{place}", l[0].called)), at: w.t };
  },
  bags: (w, c, a) => {
    const g = of(w, c);
    if (g) for (let i = 0; i + 1 < a.length; i += 2) g.got[a[i] as Good] = Math.max(0, g.got[a[i] as Good] + Number(a[i + 1]));
  },
  lose: (w, c, [share]) => {
    const g = of(w, c);
    if (g) for (const k of GOODS) g.got[k] = Math.floor(g.got[k] * (1 - Number(share)));
  },
  slower: (w, c, [h]) => {
    const g = of(w, c);
    if (g) {
      g.since += Number(h);
      g.due += Number(h);
    }
  },
  reveal: (w, c) => {
    const g = of(w, c), at = g ? standAt(g.to) : w.home.gate, p = PLACES.filter((x) => !w.places[x.id].known).sort((a, b) => apart(a.stand, at) - apart(b.stand, at))[0];
    if (p) {
      w.places[p.id].known = 1;
      tell(w, "found", `Word of ${whereIs(p.id)}. Nobody's touched ${isAre(p.called) === "are" ? "them" : "it"}, by all accounts.`, c.from);
    }
  },
  scrap: (w, c, [n]) => {
    const g = of(w, c);
    if (g) {
      const was = asTheyWere(w, g);
      after(w, g, scuffle(w, partyPeople(w, g), Number(n), { run: false }));
      g.orders = "on";
      went(w, "stood", was, undefined, Number(n));
    }
  },
  /** So many of them who can't do anything about it: lying in the road till it's dark. */
  fells: (w, c, [n]) => {
    const g = of(w, c), many = Math.min(Number(n), Math.floor(w.dead.town));
    w.dead.town -= many;
    w.home.tally.killed += many;
    for (let k = 0; k < many; k++) {
      const i = offOne(w);
      if (i) (g ? g.implants : w.home.implants).push(i);
    }
  },
  finds: (w, c, [what]) => {
    const g = of(w, c);
    if (g) g.papers.push(what);
    else discover(w, what, c.from);
  },
  gives: (w, c, [kind, grade]) => {
    const g = of(w, c), i = makeImplant(dice(w), kind, Number(grade) as 1, "taken");
    if (g) g.implants.push(i);
    else w.home.implants.push(i);
  },
});
export { onRing, holds };
