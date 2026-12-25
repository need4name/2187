// The town's real places: what's left in them, who sleeps there, what you know about them, and what comes of a
// search. Places run out. What grows, drips or charges comes back a little every day.
import { dayOf, seasonOf } from "./calendar";
import { FIXED, IMPLANT_KINDS, KINDS, N, PLACE, PLACES, kindOf, type Where } from "./content";
import { clamp, dice, newId, sum, whole } from "./dice";
import { scuffle, type Fight } from "./fights";
import { noStores, weigh } from "./home";
import { able, against, learn, makeImplant, odds, skill, stat, strainOn } from "./people";
import { GOODS, type Good, type How, type Implant, type Key, type Party, type Person, type Place, type Stores, type World } from "./types";

const some = (r: ReturnType<typeof dice>, [base, each, most]: [number, number, number], area: number) => Math.min(most, base + (each * area) / 100) * (0.75 + r.next() * 0.5);

/** The town as it is months after: every place's stock and sleepers thrown once, from the seed. */
export function town(w: World): Record<string, Place> {
  const r = dice(w), out: Record<string, Place> = {}, opens: Key["opens"][] = ["power", "water", "sky"];
  for (const p of PLACES) {
    const k = KINDS[p.kind], area = p.area * Math.min(3, p.floors), left: Partial<Stores> = {};
    for (const g of GOODS) if (k.stock[g]) left[g] = Math.max(1, Math.round(some(r, k.stock[g]!, area)));
    const asleep = FIXED.asleep[p.id] ?? Math.round(some(r, k.asleep, area) * [0.8, 1, 1.25][w.hard]);
    const implants: Implant[] = Array.from({ length: whole(r, k.implants ?? 0) }, () => makeImplant(r, r.pick(IMPLANT_KINDS), r.weighted([1, 2, 3], [6, 3, 0.5]) as 1 | 2 | 3, "before"));
    out[p.id] = {
      left, keys: r.chance(k.keys ?? 0) ? [{ id: newId(w, "k"), opens: r.weighted(opens, [4, 3, 1.4]), from: p.id }] : [], implants, asleep,
      known: FIXED.known.includes(p.id) ? 1 : 0, open: false, loud: 0, paper: [], been: null, heard: null, mine: false,
    };
  }
  return out;
}

export const what = (id: string) => PLACE[id].called;
/** "the grocer's on Broad Street": how you'd say it to somebody who has to find it. */
export const whereIs = (id: string) => `${PLACE[id].called} ${PLACE[id].where}`;
export const emptied = (p: Place) => sum(GOODS.map((g) => p.left[g] ?? 0)) < 1 && !p.keys.length && !p.implants.length;
/** What people reckon is in there, before they've seen: what that sort of place always had. */
export const promises = (id: string): Good[] => kindOf(id).gives.filter((g): g is Good => (GOODS as readonly string[]).includes(g));

/** A night and a day pass over every street: noise dies down, some go back to sleep, and what grows, grows. */
export function dayInTown(w: World) {
  const r = dice(w), grows = { spring: 0.7, summer: 1.3, autumn: 1, winter: 0 }[seasonOf(dayOf(w.t))];
  for (const [id, p] of Object.entries(w.places)) {
    p.loud = Math.max(0, p.loud - N.loudFades);
    const k = kindOf(id);
    for (const g of Object.keys(k.back ?? {}) as Good[]) {
      const most = k.stock[g]![2];
      p.left[g] = Math.min(most, (p.left[g] ?? 0) + k.back![g]! * (g === "food" ? grows : 1));
    }
    // an empty dark building doesn't stay empty for ever: somebody comes in out of the sun
    if (!p.mine && p.known > 1 && p.asleep < 4 && w.t - (p.been ?? 0) > 24 * 9 && k.asleep[0] > 0 && r.chance(0.03)) p.asleep += r.int(1, 4);
  }
}

/** What they can carry between them. */
export const canCarry = (w: World, people: Person[]) => sum(people.map((p) => N.carry + stat(w, p, "strength") * N.carryStrength));
/** How quietly a group goes: the clumsiest one in it counts for most. */
export const quiet = (w: World, people: Person[], how: How) => {
  const each = people.map((p) => stat(w, p, "speed") * 0.35 + stat(w, p, "senses") * 0.35 + skill(w, p, "scouting") * 0.5);
  return Math.min(...each) * 0.6 + (sum(each) / each.length) * 0.4 + { quietly: 2.4, "as usual": 0, "for everything": -2.6 }[how] - people.length * 0.25;
};

export interface Search {
  got: Stores;
  keys: Key[];
  implants: Implant[];
  papers: string[];
  hours: number;
  woke: number;
  fight: Fight | null;
  left: boolean; // they had to get out before they'd finished
  noise: number;
  shut: boolean; // they couldn't get in at all
}

/** Fill the bags: what they came for first, then whatever's worth most for its weight. */
export function fill(w: World, id: string, people: Person[], want: string, how: How, share = 1): { got: Stores; keys: Key[]; implants: Implant[] } {
  const p = w.places[id], got = noStores(), out = { got, keys: [] as Key[], implants: [] as Implant[] };
  let room = canCarry(w, people) * { quietly: 0.8, "as usual": 1, "for everything": 1.35 }[how] * share;
  const handy = 1 + skill(w, best(people, (x) => skill(w, x, "scavenging")), "scavenging") * 0.03;
  const order = [...new Set([want, "medicine", "charge", "filters", "rounds", "water", "food", "parts", "papers", "timber"])].filter((g): g is Good => (GOODS as readonly string[]).includes(g));
  if (want === "keys" || want === "anything") for (const g of ["papers"] as Good[]) order.unshift(...order.splice(order.indexOf(g), 1));
  for (const g of order) {
    const much = Math.min(p.left[g] ?? 0, room / N.heavy[g]);
    if (much < 0.5) continue;
    const take = Math.floor(much);
    p.left[g] = (p.left[g] ?? 0) - take;
    if (p.left[g]! < 1) p.left[g] = 0;
    got[g] += Math.round(take * (g === "medicine" || g === "parts" ? handy : 1));
    room -= take * N.heavy[g];
  }
  out.keys = p.keys.splice(0);
  out.implants = p.implants.splice(0);
  return out;
}
export const best = (people: Person[], by: (p: Person) => number) => people.reduce((a, b) => (by(b) > by(a) ? b : a));

/** How likely it is to wake them, and what somebody would say about it. */
export const wakes = (w: World, id: string, people: Person[], how: How) => {
  const p = w.places[id];
  return p.asleep ? clamp(N.wake + p.asleep * N.wakeEach + p.loud * 0.003 - quiet(w, people, how) * 0.026, 0.02, 0.95) : 0;
};

/** They go in and get on with it, without you. */
export function searchPlace(w: World, id: string, people: Person[], want: string, how: How): Search {
  const r = dice(w), p = w.places[id], k = kindOf(id), out: Search = { got: noStores(), keys: [], implants: [], papers: [], hours: 0.4, woke: 0, fight: null, left: false, noise: how === "for everything" ? 26 : how === "quietly" ? 4 : 12, shut: false };
  if (!p.open) {
    const opener = best(people, (x) => Math.max(able(w, x, "hands", "lockwork"), able(w, x, "strength", "fighting") - 2));
    learn(opener, "lockwork", 0.12);
    if (r.chance(odds(w, opener, "hands", "lockwork", 3 + k.lock * 0.8))) out.hours += 0.3;
    else if (k.lock < 7 || r.chance(odds(w, opener, "strength", "fighting", 6 + k.lock * 0.5))) out.noise += 30; // they put a shoulder to it
    else return { ...out, shut: true, hours: 1.2, noise: 45 };
    p.open = true;
  }
  p.known = Math.max(p.known, 2) as Place["known"];
  p.been = w.t;
  const chance = wakes(w, id, people, how) + (out.noise > 30 ? 0.18 : 0);
  if (p.asleep && r.chance(chance)) {
    out.woke = Math.max(1, Math.round(p.asleep * (0.12 + r.next() * 0.38)));
    const fightIt = want === "clear" || out.woke <= people.length * 1.6;
    out.fight = scuffle(w, people, out.woke, { run: !fightIt, held: 0.35 });
    p.asleep = Math.max(0, p.asleep - out.fight.killed);
    w.dead.town -= out.fight.killed;
    out.noise = Math.max(out.noise, out.fight.noise);
    out.left = out.fight.left > 0;
  }
  const up = people.filter((x) => !out.fight?.lost.includes(x.id));
  if (up.length && want !== "clear" && want !== "look") {
    const f = fill(w, id, up, want, how, out.left ? 0.35 : 1);
    Object.assign(out, { got: f.got, keys: f.keys, implants: f.implants });
    out.hours += weigh(f.got) / N.goodsHour / Math.max(1, up.length * 0.45);
  }
  if (want === "clear" && up.length && !out.left) {
    // the rest of them, one doorway at a time
    let goes = 0;
    while (p.asleep > 0 && goes++ < 12 && !out.left) {
      const n = Math.min(p.asleep, up.length + 1), f = scuffle(w, up.filter((x) => !x.dead && x.hurt < 100), n, { held: 0.6, guns: false });
      p.asleep -= f.killed;
      w.dead.town -= f.killed;
      out.hours += 0.35;
      out.woke += n;
      if (!out.fight) out.fight = f;
      else {
        out.fight.killed += f.killed;
        out.fight.hurt.push(...f.hurt);
        out.fight.bitten.push(...f.bitten);
        out.fight.lost.push(...f.lost);
      }
      if (f.lost.length || f.left > 0 || up.some((x) => x.hurt > 62)) out.left = p.asleep > 0;
    }
  }
  if (!out.left && up.length) {
    out.papers = p.paper.splice(0);
    if (emptied(p)) p.known = 3;
  }
  p.loud = clamp(p.loud + out.noise);
  for (const x of up) {
    learn(x, "scavenging", 0.09);
    learn(x, "scouting", 0.05);
    if (want === "clear") against(x, { brave: 1 }, 2);
  }
  return out;
}

/** Whoever's still on their feet in a group. Somebody else's person on their own isn't a group of yours any more. */
export const partyPeople = (w: World, g: Party) => {
  const l = g.people.map((id) => w.people[id]).filter((p) => p && !p.dead);
  return !g.friend || l.some((p) => p.camp === "home") ? l : [];
};
export const shaken = (people: Person[], much: number) => people.forEach((p) => strainOn(p, much));
export type { Where };
