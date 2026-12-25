// A new game. Everything the seed decides is decided here: the town's stores and sleepers, who the neighbours are, and
// what's hidden where. The eight you start with are always the same eight.
import home from "../content/street/bromsgrove.json";
import { hashSeed } from "../lineage/rng";
import { neighbours } from "./camps";
import { FIRST, FIRST_EIGHT, N } from "./content";
import { foreman, mood, noStores, taking } from "./home";
import { firstPerson, mark } from "./people";
import { town } from "./places";
import { hideThem } from "./story";
import { bondKey } from "./ties";
import { GOODS, type P, type Stores, type World } from "./types";

/** Up by one whenever something's added to a World, so that games put away before then are filled in (see older.ts). */
export const VERSION = 2;
const HOME = home.home as unknown as { ring: P[]; gate: P; middle: P; fire: P };

export interface Begin {
  seed: number;
  hard: 0 | 1 | 2;
  chipped: boolean; // was whoever leads on the network, before?
  first?: "saved" | "practical"; // what they did the day it stopped
  leader?: string;
  sol?: boolean; // somebody got out from under a shutter
  meds?: boolean; // Nell's tablets came home with them
  bags?: Partial<Stores>; // and whatever else did
}
export function newWorld(b: Begin): World {
  const w: World = {
    v: VERSION, seed: b.seed, dice: hashSeed(b.seed, "world"), t: 8, next: 1, town: "marlbrook", hard: b.hard, leader: b.leader ?? "mara", chipped: b.chipped, people: {}, bonds: {},
    home: {
      ring: HOME.ring, gate: HOME.gate, middle: HOME.middle, fire: HOME.fire,
      wall: { gate: { health: 66, tier: 0, gaveWay: null }, north: { health: 80, tier: 0, gaveWay: null }, east: { health: 74, tier: 0, gaveWay: null }, south: { health: 71, tier: 0, gaveWay: null }, west: { health: 52, tier: 0, gaveWay: null } },
      plan: null, taken: [], yard: { well: 0, tanks: 1, beds: 1, glass: 0, panels: 0, lamps: 4, towers: 0, traps: 0, stove: 0 }, works: [], stores: { ...noStores(), food: 32, water: 16, timber: 10, charge: 6, rounds: 12, parts: 4, filters: 4 }, keys: [], implants: [], settlers: 0,
      spirits: 52, moods: [], rations: "full", lit: true, warm: "wood", tally: { killed: 0, came: 0, left: 0, born: 0, buried: 0 },
    },
    places: {}, camps: {}, parties: [], calls: [], news: [], below: { phase: 0, seen: 0, keys: 0, power: 0, hands: 0, began: 0, turned: null, slowed: 0, helped: 0, friend: 0 }, dead: { town: 0, first: 0, follow: 0 },
    found: [], tied: [], passing: null, siege: null, table: null, inside: null, name: { quiet: 0, hard: 0, kind: 0, word: 0 }, coalition: null, radio: false, last: {}, flags: {}, record: { best: 0, days: 0, raids: 0, nights: 0, held: 0 }, over: null,
  };
  for (const id of FIRST_EIGHT) firstPerson(w, id);
  for (const [a, x, like, spark] of FIRST.like) w.bonds[bondKey(a, x)] = { like, spark, tie: like > 38 ? "friends" : "", since: -24 * 60 };
  const lead = w.people[w.leader];
  lead.chip = b.chipped;
  if (b.first) mark(w, lead, b.first);
  if (b.sol) {
    firstPerson(w, "sol");
    w.bonds[bondKey("sol", lead.id)] = { like: 46, spark: 0, tie: "friends", since: -24 * 100 };
  }
  if (b.meds) w.people.nell.sick -= 20;
  // what's left of it by the spring
  for (const g of GOODS) if (b.bags?.[g]) w.home.stores[g] += Math.round(b.bags[g]! * 0.6);
  w.home.taken.push({ ...taking(w, "church"), rooms: [{ kind: "chapel" }], shut: 1 });
  w.camps = neighbours(w);
  w.places = town(w);
  hideThem(w);
  w.dead.first = Math.round(N.deadFirst[w.hard] + Object.values(w.places).reduce((n, p) => n + p.asleep, 0));
  w.dead.town = w.dead.first;
  mood(w, "Still here", 5, 0.2);
  foreman(w);
  return w;
}
