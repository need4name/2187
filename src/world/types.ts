// Everything that lasts in a game of 2187: one plain object, so it can be copied, saved, sent to the screen and
// simulated for years without one. Rules over it are pure from the outside (world in, world out); inside a rule they
// work on a copy of their own. Time is counted in hours from midnight on the first day. Distances are map units, 2 to
// the metre. Nothing here knows how it's drawn.
import type { Inside } from "../inside/types";
import type { Opening } from "../opening/types";
import type { Genome } from "../lineage/genes";

export type P = [number, number];

// --- people
export const STATS = ["strength", "speed", "toughness", "senses", "hands", "wits", "nerve", "charm"] as const;
export type Stat = (typeof STATS)[number];
export const SKILLS = ["lockwork", "climbing", "medicine", "building", "shooting", "fighting", "scavenging", "hacking", "bargaining", "scouting", "machines"] as const;
export type Skill = (typeof SKILLS)[number];
/** Each runs from -2 to 2: brave or cowardly, kind or cruel, generous or greedy, honest or deceitful, patient or
 *  impulsive, loyal or fickle. */
export const NATURES = ["brave", "kind", "generous", "honest", "patient", "loyal"] as const;
export type Nature = (typeof NATURES)[number];

/** What somebody does when they're at home. */
export type Job = "rest" | "watch" | "mend" | "build" | "grow" | "doctor" | "make" | "train" | "study" | "teach" | "talk";

export interface Implant {
  kind: string; // content/world/implants.json
  make: string;
  grade: 0 | 1 | 2 | 3; // salvage, mass, premium, military
  from: "before" | "made" | "taken" | "bought"; // where it came from: taken = off one of the dead
  odd: boolean; // it isn't quite what it seems, and nobody has noticed
  looked: boolean; // somebody has had it in bits on the kitchen table
  told?: boolean; // and could say whether it really cools
  sure?: boolean; // and was good enough at it to know there was nothing else to find
}

export interface Wound {
  what: string; // content/world/wounds.json
  since: number; // hours
}

/** How somebody looks, for their portrait, their small head and their figure on the map. */
export interface Looks {
  face: string | null; // one of the portraits drawn by hand, if they have one
  style: string;
  beard: string;
  top: string;
  shirt: [string, number];
  trim: [string, number];
  mark: string[];
  seed: number;
  shape: string; // their figure: plain, pack, hood
}

export interface Person {
  id: string;
  name: string;
  camp: string; // "home", another camp's id, or "" for nobody's
  sex: "F" | "M"; // only for how they're drawn and who carries a child; never for who may love whom
  born: number; // the day, counted from the first (before it: minus)
  parents: [string, string] | null;
  genome: Genome;
  looks: Looks;
  stats: Record<Stat, number>;
  skills: Record<Skill, number>;
  nature: Record<Nature, number>;
  past: string; // what they were before (content/world/pasts.json)
  marks: string[]; // earned: scarred, survivor, grieving...
  chip: boolean; // born into the network
  implants: Implant[];
  hurt: number; // 0 well, 100 dead
  wounds: Wound[];
  bite: { at: number; where: string; days: number; known: boolean; gone: boolean; tries?: number } | null; // days: until it takes them; gone: it was cut out in time; tries: how often somebody's cut and missed some
  sick: number; // fever, 0 to 100
  tired: number; // 0 to 100
  strain: number; // 0 to 100
  cope: string | null; // what they do when it's too much
  job: Job;
  set: boolean; // you gave them this job yourself, so nobody moves them off it
  out: string | null; // the group they're out with
  away: { camp: string; why: "guest" | "envoy" | "held"; since: number } | null;
  baby: { with: string; due: number } | null;
  loyal: number; // to you, 0 to 100
  last: Record<string, number>; // when something last happened to them, by name
  dead: { at: number; how: string } | null;
}

export type Tie = "" | "friends" | "close" | "together" | "over" | "kin" | "enemies";
/** What two people are to each other, kept under both their names in order: "jo|kit". */
export interface Bond {
  like: number; // -100 to 100
  spark: number; // whether it could be love, -1 to 1: settled when they meet
  tie: Tie;
  since: number;
}

// --- things
export const GOODS = ["food", "water", "medicine", "timber", "charge", "rounds", "parts", "filters", "plm", "papers"] as const;
export type Good = (typeof GOODS)[number];
export type Stores = Record<Good, number>;
/** A key to something old: where it opens, once anybody knows. */
export interface Key {
  id: string;
  opens: "power" | "water" | "sky";
  from: string;
}

// --- home
export const POSTS = ["gate", "north", "east", "south", "west"] as const;
export type Post = (typeof POSTS)[number];
export interface Stretch {
  health: number; // 0 to 100
  tier: number; // 0 junk, 1 timber, 2 containers, 3 plated
  gaveWay: number | null; // when it last did
}
export type RoomKind = "beds" | "kitchen" | "store" | "workshop" | "clinic" | "study" | "school" | "market" | "chapel";
export interface Room {
  kind: RoomKind;
}
/** A building you've taken in, or an outpost if it's outside the wall. */
export interface Taken {
  id: string;
  since: number;
  rooms: Room[];
  most: number; // how many rooms it has
  shut: number; // how well its windows and doors are closed up: 0 open, 1 boarded, 2 barred, 3 plated
  post: boolean; // it stands outside the wall
  crew: number; // settlers who live there, if it does
}
export interface Yard {
  well: number;
  tanks: number;
  beds: number; // growing beds
  glass: number; // lots of four beds with old windows over them, for the winter
  panels: number;
  lamps: number;
  towers: number;
  traps: number;
  stove: number;
}
export interface Work {
  id: string;
  what: string; // content/world/works.json, or "room:clinic@longhouse", "shut@lodge", "wall"
  need: number; // days of one person's work
  done: number;
}
export interface Home {
  ring: P[];
  gate: P;
  middle: P;
  fire: P;
  wall: Record<Post, Stretch>;
  plan: { ring: P[]; long: number } | null; // a longer wall, staked out
  taken: Taken[];
  yard: Yard;
  works: Work[];
  stores: Stores;
  keys: Key[];
  implants: Implant[]; // not fitted to anyone
  settlers: number;
  spirits: number; // 0 to 100
  moods: Reason[]; // why: what's been lifting them up or getting them down lately
  rations: "full" | "short";
  lit: boolean; // lamps along the wall at night
  warm: "wood" | "charge" | "none";
  tally: { killed: number; came: number; left: number; born: number; buried: number };
}

// --- the town
export interface Place {
  left: Partial<Stores>;
  keys: Key[];
  implants: Implant[];
  asleep: number;
  known: 0 | 1 | 2 | 3; // 0 never seen, 1 seen from outside, 2 you've been in, 3 searched right through
  open: boolean; // somebody's had the door off
  loud: number; // how stirred up the street round it is, 0 to 100
  paper: string[]; // things to be found there that don't add up
  been: number | null;
  heard: number | null; // how many somebody thought they could hear in there
  mine: boolean; // it's been kept, as an outpost or behind the wall
  on?: number; // somebody's started it up, since when
  told?: { what: string; by: string; at: number }; // somebody's seen something put away in there, or somebody
}

export type Temper = "holdouts" | "boats" | "guards" | "gang" | "believers" | "machines" | "rest";
export interface Reason {
  why: string; // in words: "Traded fairly"
  worth: number; // now; fades towards 0
  fades: number; // a day
}
export interface Pact {
  kind: "peace" | "trade" | "defence" | "together"; // together = in your coalition
  since: number;
}
export interface Camp {
  id: string;
  temper: Temper;
  name: string;
  met: 0 | 1 | 2; // 0 nobody knows they're there, 1 their smoke's been seen, 2 you've spoken
  since: number;
  people: number;
  leader: string;
  seconds: string[];
  stores: Stores;
  wall: number; // 0 to 100
  reasons: Reason[]; // why they think of you as they do
  towards: Record<string, number>; // what they think of the other camps
  pacts: Pact[];
  war: number | null; // with you, since when
  feud: Record<string, number>; // with other camps, since when
  owes: number; // favours: they owe you (+) or you owe them (-)
  knows: number; // how much they know about you, 0 to 100
  held: number; // how far somebody else has their hands on them, 0 to 100. Never shown.
  idea: { what: string; at: number; on: string; hour: number } | null; // what they're up to
  uncovered: string[]; // what you've found out about them
  gone: { at: number; how: string } | null;
  last: Record<string, number>;
  keys?: Key[]; // to what, they couldn't tell you
}

// --- groups out
export type How = "quietly" | "as usual" | "for everything";
export type Trouble = "call" | "sort" | "home";
export type For = "food" | "water" | "medicine" | "timber" | "charge" | "rounds" | "parts" | "keys" | "anything" | "clear" | "look" | "talk" | "trade" | "raid" | "listen" | "take" | "find";
export interface Party {
  id: string;
  people: string[]; // the first leads
  all?: string[]; // whoever set out: at home nobody knows any different till they're missed
  to: { kind: "place" | "camp" | "spot"; id: string; at: P };
  why: For;
  how: How;
  trouble: Trouble;
  left: number; // when they set out
  due: number;
  state: "out" | "there" | "back";
  since: number; // when that began
  far: number; // how long the way is
  turned?: number; // how much of the way there they'd done when they turned for home, 0 to 1
  got: Stores;
  keys: Key[];
  implants: Implant[];
  papers: string[];
  with: Stores | null; // what they took along, to trade or to give
  stay: number; // how long they're there, once they've got there
  street: boolean; // the streets are being walked for real: leave their steps alone
  orders: string | null; // the last thing you told them, for whoever's walking them: on, home, hide, run
  behind: number; // how many are coming along after them
  late: boolean;
  walked?: number; // how far from home they are by the string, while they're being walked
  holds?: number; // sitting it out behind a door that shuts, till then
  rush?: boolean; // running for home, whatever's in the way
  friend?: Lent; // somebody of another camp's, come along: the last of `people`
}
/** Somebody from another camp who'd come out with you, and how much of what's found they'd want for it. */
export interface Lent {
  who: string;
  camp: string;
  share: number; // 0 to 1
}

// --- somebody needs you
export interface Tag {
  icon: string;
  word: string;
  says: string;
  do: string;
  bad?: boolean;
  best?: boolean;
}
export interface Call {
  id: string;
  what: string; // which kind it is, so the same thing isn't asked twice
  at: number;
  from: string | null; // a person
  camp: string | null; // or a camp speaking for itself
  where: string; // "Ada at the old school"
  says: string;
  tags: Tag[];
  who: Record<string, string>; // the others in it, by their part
  until: number | null; // it settles itself after this
  then: string; // and this is how
}

export interface News {
  at: number;
  kind: "night" | "in" | "life" | "camp" | "home" | "found" | "death" | "story" | "warn";
  says: string;
  who: string | null;
}

/** What's on the table between you and another camp: theirs on one side, yours on the other. */
export interface Table {
  camp: string;
  party: string | null; // the group that's gone to them, or nobody if they've come to you
  room: number; // how much can be carried away
  give: Partial<Stores>;
  take: Partial<Stores>;
  keys: string[]; // ids of keys you'd part with
  after?: string[]; // and of theirs that you're after
  who?: string; // whoever's come to you to do it, if somebody has
  told?: Tell[]; // and what you'd tell them, to anybody who'd sooner have that
  says?: string; // what they've just said, when it isn't about what's on the table
}
/** What only you could tell somebody: how many you are, who you are, and when the watch changes. */
export type Tell = "heads" | "names" | "watch";

/** A night at the wall, half an hour at a time. */
export interface Siege {
  t: number; // when it began
  till: number;
  who: "dead" | string; // or a camp's id
  coming: number; // still out there and on their way
  first: number;
  on: Record<Post, number>;
  from: Post; // where most of them come from
  sharp: number; // how well they find the weakest stretch, 0 to 1
  guards: Record<string, Post>;
  mates: Record<Post, number>; // settlers on each stretch
  bigs: { at: Post; left: number }[]; // the ones that break walls down, and how much more each of them will take
  bigCome: number; // how many of those are still on their way
  over: number; // how many have come over the top
  ear: Post | null; // one that stands off by itself, and the side it stands on
  heard: boolean; // somebody's noticed it
  tried: number; // when somebody last had a go at it
  inside: number;
  killed: number;
  guns: boolean;
  lure: Post | null; // somebody's out there making a noise
  helps: number; // friends' people on the wall
  all: boolean; // everyone's been got up
  hidden: boolean; // the ones who can't fight are shut away somewhere
  hurt: string[];
  lost: string[];
  settlers: number; // lost
  broke: Post[];
  says: { t: number; says: string; bad: boolean }[];
  played: boolean; // you're running it yourself
  done: "dawn" | "clear" | "fell" | null;
}

/** What's going on behind it all. Nothing in here is ever said on screen. */
export interface Below {
  phase: number; // 0 to 5
  seen: number; // each of these runs from 0 to 100
  keys: number;
  power: number;
  hands: number;
  began: number; // when this phase did
  turned: number | null;
  slowed: number; // days bought
  helped: number; // how much you've handed over without knowing it
  friend: number; // the other one
}

export interface World {
  v: number;
  seed: number;
  dice: number; // where the next throw comes from
  t: number; // hours
  next: number; // for ids
  town: string;
  hard: 0 | 1 | 2;
  leader: string;
  chipped: boolean;
  people: Record<string, Person>;
  bonds: Record<string, Bond>;
  home: Home;
  places: Record<string, Place>;
  camps: Record<string, Camp>;
  parties: Party[];
  calls: Call[];
  due?: { at: number; c: Call; steps: { verb: string; args: string[]; blocks: unknown[] }[] }[]; // what's still to come of something you said, some other day
  news: News[];
  below: Below;
  dead: { town: number; first: number; follow: number }; // the dead: in the whole town, how many there were, and how many are following somebody home
  found: string[]; // what doesn't add up, in the order it was found
  tied: string[]; // which of those have been put together: "a|b"
  passing: { who: string | null; camp: string | null; says: string; at: number; bad?: "hurt" | "lost" } | null; // the last thing somebody said in passing
  siege: Siege | null; // a bad night, while it's happening
  table: Table | null; // you're trading: nothing moves until it's settled
  inside: Inside | null; // you've gone in with them, a step at a time
  opening?: Opening | null; // the day it happened, while that's what's being played
  name: { quiet: number; hard: number; kind: number; word: number }; // what people say about you
  coalition: { since: number; name: string; rules: string[]; seat: string } | null;
  radio: boolean;
  /** who's been heard on it from further off: how much they've said, when, and the last of it */
  far?: Record<string, { n: number; t: number; says: string; stopped?: number; back?: boolean }>;
  last: Record<string, number>; // when each kind of thing last happened
  flags: Record<string, number>;
  record: { best: number; days: number; raids: number; nights: number; held: number };
  over: { at: number; how: string } | null;
}
