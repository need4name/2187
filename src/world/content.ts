// The long game's content, read once and given its shape. Everything here is data anyone can change without touching a
// rule; the tests check it hangs together.
import crew from "../content/people/crew.json";
import pack from "../content/people/lineage.json";
import grounds from "../content/world/marlbrook.camps.json";
import implants from "../content/world/implants.json";
import kinds from "../content/world/kinds.json";
import marks from "../content/world/marks.json";
import town from "../content/world/marlbrook.places.json";
import names from "../content/world/names.json";
import numbers from "../content/world/numbers.json";
import pasts from "../content/world/pasts.json";
import people from "../content/world/people.json";
import rooms from "../content/world/rooms.json";
import works from "../content/world/works.json";
import wounds from "../content/world/wounds.json";
import type { Pack } from "../lineage/genes";
import type { Good, Key, P, RoomKind, Skill, Stat, Stores, Temper } from "./types";

export const N = numbers;
export const PACK = pack as unknown as Pack;
export const NAMES = names as { F: string[]; M: string[] };
export type Bits<K extends string> = Partial<Record<K, number>>;

export const PASTS = pasts as unknown as Record<string, { says: string; stat: Bits<Stat>; skill: Bits<Skill> }>;
export const MARKS = marks as unknown as Record<string, { name: string; says: string; stat: Bits<Stat>; days?: number; hidden?: boolean }>;
export const WOUNDS = wounds as unknown as Record<string, { name: string; hurt: number; stat: Bits<Stat>; days?: number; fits?: string }>;
export const IMPLANTS = implants as unknown as { grades: string[]; worth: number[] } & Record<string, { name: string; makes: string[]; says: string; better?: string; stat: Bits<Stat>; skill?: Bits<Skill>; odd: number; cools?: boolean; lies?: boolean }>;
export const IMPLANT_KINDS = Object.keys(implants).filter((k) => !["about", "grades", "worth"].includes(k));

export interface Kind {
  sign: string | null;
  gives: string[];
  stock: Partial<Record<Good, [number, number, number]>>;
  asleep: [number, number, number];
  lock: number;
  floor: string;
  back?: Partial<Stores>;
  keys?: number;
  implants?: number;
  watched?: boolean;
}
export const KINDS = kinds as unknown as Record<string, Kind>;
export const FIXED = kinds.fixed as { asleep: Record<string, number>; known: string[] };

/** A real place: where it is on the map never changes, so it isn't part of the world's state. */
export interface Where {
  id: string;
  kind: string;
  called: string;
  where: string;
  middle: P;
  door: P;
  stand: P;
  out: P;
  pieces: number[];
  area: number;
  floors: number;
  long: number; // metres
  wide: number;
  turn: number;
  far: number; // from home's first gate, in map units
}
export const PLACES = (town.places as unknown as Where[]).slice();
export const PLACE: Record<string, Where> = Object.fromEntries(PLACES.map((p) => [p.id, p]));
/** Buildings close enough to home to take in behind the wall. */
export const NEAR = town.near as unknown as Omit<Where, "kind" | "where" | "far">[];
/** And every other building a longer wall could reach. Nobody's named these: they're known by their street. */
export const LOTS = (town as unknown as { lots: [number, number, number, number, number, number, number, number, number, number, number, number, number, number, string][] }).lots.map(([i, mx, my, dx, dy, sx, sy, ox, oy, area, floors, long, wide, turn, street]) => ({
  id: `b${i}`, middle: [mx, my] as P, door: [dx, dy] as P, stand: [sx, sy] as P, out: [ox, oy] as P, pieces: [i], area, floors, long, wide, turn, street,
  called: `${area < 34 ? "a shed" : area * floors < 58 ? "a garage" : area * floors < 260 ? "a house" : area * floors < 620 ? "a big house" : "a long building"}${street ? ` on ${street}` : ""}`,
}));
export const NEARBY: Record<string, (typeof NEAR)[number]> = Object.fromEntries([...NEAR, ...LOTS].map((p) => [p.id, p]));
export const kindOf = (id: string): Kind => KINDS[PLACE[id].kind];

export const FIRST = people as unknown as Record<string, { age: number; past: string; stats: number[]; skills: Bits<Skill>; nature: number[]; marks: string[]; job: string; sick?: number }> & { like: [string, string, number, number][] };
export const CREW = crew as unknown as Record<string, { name: string; shape: string; portrait: { sex: "F" | "M"; age: string; seed: number; style: string; beard: string; top: string; shirt: [string, number]; trim: [string, number]; mark: string[]; hairCol?: string; pheno: Record<string, string | number> } }>;
/** The ones who are there whatever you do. Anybody marked "later" turns up, or doesn't. */
export const FIRST_EIGHT = Object.keys(crew).filter((k) => k !== "about" && !(crew as Record<string, { later?: boolean }>)[k].later);

export interface WorkKind {
  name: string;
  says: string;
  timber: number;
  parts: number;
  days: number;
  roof?: number;
  yard?: number;
  most?: number;
  icon: string;
}
export const WORKS = works as unknown as Record<string, WorkKind>;
export const YARD = ["tank", "bed", "glass", "panel", "lamp", "tower", "traps", "stove", "well", "radio"] as const;
export const TIERS = works.tiers as { name: string; says: string; strong: number; timber: number; parts: number; days: number }[];
export const SHUT = works.shut;
export const TAKE = works.take;
export const DOWN = works.down;
export const ROOMS = rooms as unknown as Record<RoomKind, { name: string; says: string; timber: number; parts: number; days: number; suits: string[] }>;
export const ROOM_KINDS = Object.keys(rooms).filter((k) => k !== "about") as RoomKind[];

export interface Someone {
  name: string;
  sex: "F" | "M";
  age: number;
  past: string;
  nature: number[];
  ambition: string;
  secret: string;
  chip?: boolean;
  machine?: boolean;
}
/** Where another camp stands and what sort of people they are. What becomes of them is part of the world's state. */
export interface Grounds {
  name: string;
  temper: Temper;
  people: number;
  wall: number;
  tier: number;
  smoke: string;
  ring: P[];
  gate: P;
  middle: P;
  fire: P;
  stores: Stores;
  wants: Partial<Stores>;
  has: Partial<Stores>;
  leader: Someone;
  seconds: Someone[];
  towards: Record<string, number>;
  held: number;
  keys?: Key["opens"][]; // what they've got a key to, and don't know it
}
export const GROUNDS = Object.fromEntries(Object.entries(grounds).filter(([k]) => k !== "about")) as unknown as Record<string, Grounds>;
export const CAMP_IDS = Object.keys(GROUNDS);
/** Where somebody waits outside another camp's gate, and how far that is from ours. */
export const OUTSIDE: Record<string, { stand: P; far: number }> = Object.fromEntries((town.camps as unknown as { id: string; stand: P; far: number }[]).map((c) => [c.id, c]));
