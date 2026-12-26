// The floor of a building, while you're taking people through it a turn at a time (bible 8). One tile is a metre and a
// bit. Walls stand on the lines between tiles, wherever one room meets another, so a room is just a number on each of its
// tiles. All of it is plain data inside the world, so a game put away half way through a building carries on from there.
import type { Good, Implant, Key } from "../world/types";

export type Pace = "creep" | "walk" | "run";
/** What sort of door: a gap with no door in it, wood, steel, bars you can see through, a vault's, a fence's gate. */
export type DoorKind = "gap" | "wood" | "steel" | "bars" | "vault" | "gate" | "glass";
export interface Door {
  a: number; // a tile...
  b: number; // ...and the one to the right of it, or below it
  kind: DoorKind;
  open: boolean;
  lock: number; // 0: it isn't. Otherwise how hard it is, up to 9
  hold: number; // blows it'll take from the wrong side
  gone: boolean; // off its hinges
  kept?: boolean; // somebody keeps this one locked, and would notice it stood open
}
export interface RoomPart {
  name: string; // "the back room"
  lit: boolean; // it has windows
  out: boolean; // it's outdoors
  floor: string; // what's underfoot: boards, tiles, stone, carpet, dirt
}
/** Anything standing about. `solid`: in the way; `tall`: you can't see over it. */
export interface Thing {
  what: string;
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
  tall: boolean;
  look: number; // which of a few versions of it
}
export type PileOf = Good | "key" | "implant" | "paper";
export interface Pile {
  on: number; // which thing it's in or on, or -1: it's lying on the floor
  at: number; // the tile
  of: PileOf;
  much: number;
  was: number;
  /** what it is, when it's one particular thing */
  key?: Key;
  implant?: Implant;
  paper?: string;
}
export interface Bag {
  goods: Partial<Record<Good, number>>;
  keys: Key[];
  implants: Implant[];
  papers: string[];
}
export type Doing = "fill" | "grab" | "open" | "shut" | "pick" | "kick" | "drill" | "strike" | "shoot" | "throw" | "round" | "ring" | "drop" | "brace" | "use" | "watch" | "bind" | "shout";
export interface Job {
  do: Doing;
  on: number; // a pile, a door, one of them, a thing, a use or a tile, depending
  turns: number;
  /** somebody was stood where they meant to be, so they've gone round to the next spot along */
  again?: boolean;
}
/** One of yours. */
export interface Mate {
  who: string;
  at: number;
  was: number; // where they stood a turn ago
  trail: number[]; // and the tiles they've come through since
  left: boolean;
  way: number[]; // the tiles still to go, the next one first
  pace: Pace;
  job: Job | null;
  bag: Bag;
  out: boolean; // they've gone, with what they had
  away: number; // turns until they've got round the outside
  loud: boolean; // they made some noise this turn
  bound?: boolean; // somebody's seen to them already
  /** somebody of another camp's, and what they've been asked to do. How they do it is up to them */
  friend?: Role;
  machine?: boolean; // and it isn't anybody, quite: none of the dead ever look at it
  off?: "bolts" | "slips"; // they're leaving, whatever you say
  warm?: number; // eyes that see anything warm through a wall, this far
  shouts?: number; // how often they've made a noise out there and had nothing come
}
export type Role = "with" | "door" | "noise";
/** One of them: 0 asleep, 1 stirring, 2 awake, 3 after somebody. Or one of somebody else's people, on guard. Or, once,
 *  just somebody: "folk", going about their morning. */
export interface Other {
  id: number;
  at: number;
  was: number;
  trail: number[];
  is: 0 | 1 | 2 | 3;
  kind: "" | "quick" | "big" | "hears" | "guard" | "folk";
  hp: number;
  calm: number; // quiet turns until they settle down a step
  goal: number | null; // where the noise was
  prey: string | null;
  round: number[]; // a guard's walk, tile by tile, or nothing
  leg: number;
  face: number; // which way a guard's looking: 0 up, 1 right, 2 down, 3 left
  left: boolean;
  rags: number;
  hair: number;
  seen: boolean; // one of yours has seen this one
  down: boolean;
  name?: string; // who they are, or who they were, if it's anybody you know
  stopped?: boolean; // stopped dead, where they stood
  iron?: boolean; // a machine: there's no warmth in it to see
  fails?: boolean; // there's hardly anything left in this one: cold, slow, and hard to wake
  felt?: number; // the turn somebody last saw it by its warmth, through whatever was in the way
  ajar?: number; // a door they've noticed stood open, on their way to see to it
}
/** Something laid out by hand to be used, or somebody to talk to: the opening has them, other buildings don't. */
export interface Use {
  id: string;
  tiles: number[]; // touch any of these
  turns: number;
  r: number; // how far it's heard
  hands: number; // how many can help
  on: boolean; // it's there to be used now
  who?: number; // it's one of the others: wherever they've got to
}
/** Something that happened this turn, for the screen to show and for whoever's speaking to mention. */
export interface Beat {
  is: "warm" | "bolts" | "leads" | "curious" | "bound" | "through" | "ajar" | "shuts" | "heard" | "noise" | "blow" | "hurt" | "bitten" | "lost" | "down" | "shot" | "missed" | "woke" | "stirs" | "after" | "seen" | "goods" | "full" | "got" | "opened" | "broke" | "stuck" | "there" | "out" | "bang" | "arrive" | "spotted" | "calls" | "thrown" | "round" | "locked" | "wary" | "used" | "turned" | "freed";
  at?: number;
  to?: number;
  r?: number; // how far a noise carries
  who?: string;
  n?: number;
  id?: number;
  of?: string;
}
export interface Inside {
  party: string;
  place: string; // where it is: a place's id, a camp's, or a scene's
  camp: string | null; // it's somebody else's store, and that's who it belongs to
  called: string;
  kind: string; // what sort of floor it is
  want: string; // what they came for
  clear: boolean; // they've come to empty it of the dead
  dark: boolean;
  far?: number; // how far anybody sees out of doors in this weather, against a clear day
  w: number;
  h: number;
  room: number[]; // which room each tile's in
  rooms: RoomPart[];
  doors: Door[];
  things: Thing[];
  glass: number[]; // tiles with broken glass on them
  piles: Pile[];
  mates: Mate[];
  others: Other[];
  more: number; // how many more are asleep in the rest of the building
  held?: { who: string; at: number } | null; // somebody of yours, sat in there with no laces
  stairs: number | null; // and where they'd come from
  coming: number; // how many of those are on their way
  round: { front: number; back: number } | null; // a way round the outside, and the tile at each end of it
  turn: number;
  seen: number[]; // 1 for each tile somebody's had a look at
  throws: number;
  noise: number; // the loudest it's been, 0 to 100
  woke: number;
  killed: number;
  hurt: { who: string; what: string }[];
  bitten: string[];
  lost: string[];
  rounds: number;
  spotted: string[]; // which of yours their guards have had a look at
  dropped: boolean;
  going: boolean; // everybody's been told to get out
  ringing: { at: number; left: number } | null; // somebody's set the bell off
  beats: Beat[];
  over: boolean;
  led?: number; // how many of them somebody's gone off down the road with
  /** the day it happened: things to use, nobody hurt past mending, and for so many turns none of them has noticed you */
  uses?: Use[];
  calm?: boolean; // an ordinary morning, with nobody about who'd mind being heard
  marks?: number[]; // and what else to pick out in gold: the way on, mostly
  gentle?: boolean;
  blind?: number;
}
