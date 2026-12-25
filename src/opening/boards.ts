// The floors of the day it happened, laid out by hand: a kitchen, the chemist's, two minutes of road, and the church.
// Each is drawn in letters, a letter to a tile and a letter to a room; walls come by themselves wherever two letters meet.
import { gridOf } from "../inside/floor";
import type { Door, DoorKind, Inside, RoomPart, Thing } from "../inside/types";

type Put = [what: string, x: number, y: number, w?: number, h?: number, look?: number];
interface Drawn {
  rows: string[];
  rooms: Record<string, [name: string, floor: string, lit?: boolean]>;
  things: Put[];
  doors: [x: number, y: number, way: "r" | "d", kind: DoorKind, o?: { open?: boolean; lock?: number; hold?: number }][];
}
export type Laid = Pick<Inside, "w" | "h" | "room" | "rooms" | "doors" | "things" | "glass">;

const LOW = new Set(["counter", "till", "crate", "desk", "table", "bed", "bench", "pew", "altar", "case", "pot", "vehicle", "sink", "font", "stool", "candles"]), FLAT = new Set(["chair", "notice", "telly", "clock", "steps", "litter", "signpost"]);
export const thing = ([what, x, y, w = 1, h = 1, look = 0]: Put): Thing => ({ what, x, y, w, h, solid: !FLAT.has(what), tall: !FLAT.has(what) && !LOW.has(what), look });

export const BOARDS: Record<"home" | "shop" | "street" | "church", Drawn> = {
  // two rooms and a hall that's shared with next door
  home: {
    rows: [
      "bbbbkkkkk",
      "bbbbkkkkk",
      "bbbbkkkkk",
      "hhhhhhhhh",
      "hhhhhhhhh",
      "sssssssss",
      "sssssssss",
    ],
    rooms: { b: ["the bedroom", "carpet", true], k: ["the kitchen", "tiles", true], h: ["the hall", "boards", true], s: ["the street", "paving", true] },
    things: [["bed", 0, 0, 2, 2, 2], ["cabinet", 3, 0], ["notice", 5, 0, 1, 1, 1], ["sink", 6, 0], ["fridge", 8, 0], ["table", 7, 2, 1, 1, 1], ["chair", 8, 2], ["bench", 0, 3, 2, 1], ["pot", 8, 3]],
    doors: [[3, 1, "r", "gap"], [5, 2, "d", "wood", { open: true }], [4, 4, "d", "wood"]],
  },
  // the shop, the stores behind it, and the alley behind that
  shop: {
    rows: [
      "aaaaaaaaaaa",
      "cccccccoooo",
      "cccccccoooo",
      "cccccccoooo",
      "nnnnnnnnnnn",
      "nnnnnnnnnnn",
      "nnnnnnnnnnn",
      "nnnnnnnnnnn",
      "nnnnnnnnnnn",
      "nnnnnnnnnnn",
      "sssssssssss",
      "sssssssssss",
    ],
    rooms: { a: ["the alley", "dirt", true], c: ["the stores", "concrete"], o: ["the back office", "boards"], n: ["the shop", "tiles", true], s: ["the High Street", "paving", true] },
    things: [
      ["cabinet", 0, 1], ["rack", 4, 1, 2, 1], ["rack", 0, 3, 2, 1, 1], ["crate", 4, 3], ["desk", 9, 1, 2, 1, 1], ["chair", 9, 2], ["pot", 10, 3],
      ["fridge", 0, 4], ["cabinet", 2, 4], ["clock", 9, 4], ["counter", 2, 5, 4, 1], ["till", 6, 5], ["shelf", 1, 7, 1, 2, 1], ["shelf", 3, 7, 1, 2, 2], ["shelf", 7, 7, 1, 2, 3], ["bench", 9, 9, 1, 1], ["steps", 10, 7],
    ],
    doors: [[8, 3, "d", "wood", { lock: 3, hold: 5 }], [6, 2, "r", "wood", { open: true, hold: 4 }], [2, 0, "d", "steel"], [5, 9, "d", "glass"]],
  },
  // from the mouth of the alley to the end of Hill Lane, on the worst morning there's ever been to walk it
  street: {
    rows: [
      "rrrrrrrrrrr",
      "rrrrrrrrrrr",
      "wwwwrrrrrrr",
      "wwwwrrrrrrr",
      "wwwwrrrrrrr",
      "wwwwrrrrrrr",
      "rrrrrrrrrrr",
      "rrrrrrrrrrr",
      "rrrrrrrrrrr",
      "rrrrrrrrvvv",
      "rrrrrrrrvvv",
      "rrrrrrrrvvv",
      "rrrrrrrrrrr",
      "rrrrrrrrrrr",
      "rrrrrrrrrrr",
      "aaaarrrrrrr",
      "aaaarrrrrrr",
    ],
    rooms: { r: ["the road", "road", true], w: ["the launderette", "tiles"], v: ["the bookmaker's", "carpet"], a: ["the alley", "dirt", true] },
    things: [
      ["machine", 0, 2, 2, 1], ["machine", 2, 2, 2, 1], ["bench", 3, 4], ["vehicle", 4, 10, 2, 3, 2], ["vehicle", 6, 6, 2, 3, 3], ["vehicle", 5, 2, 2, 3, 1], ["vehicle", 9, 2, 2, 3, 0], ["crate", 9, 5], ["crate", 10, 5], ["signpost", 5, 0], ["bench", 10, 13], ["desk", 9, 10], ["pot", 0, 8],
    ],
    doors: [[1, 5, "d", "steel", { lock: 9, hold: 13 }], [7, 10, "r", "steel", { lock: 95, hold: 99 }], [3, 15, "r", "gap"]],
  },
  // three ways in, and the pews move
  church: {
    rows: [
      "bbbbbbbbbbb",
      "vvvvnnnnnnk",
      "vvvvnnnnnnk",
      "vvvvnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "nnnnnnnnnnk",
      "sssssssssss",
    ],
    rooms: { b: ["round the back", "dirt"], v: ["the vestry", "boards"], n: ["the church", "stone", true], k: ["the yard", "dirt"], s: ["the street", "paving"] },
    things: [
      ["cabinet", 2, 1], ["desk", 0, 3, 1, 1], ["altar", 6, 1, 2, 1], ["candles", 5, 1, 1, 1, 1], ["candles", 8, 1, 1, 1, 1], ["telly", 1, 4], ["pew", 1, 6, 3, 1], ["pew", 6, 6, 3, 1], ["pew", 1, 8, 3, 1], ["pew", 5, 8, 3, 1], ["pew", 1, 10, 3, 1], ["pew", 6, 10, 3, 1], ["pew", 6, 12, 2, 1], ["font", 1, 12],
    ],
    doors: [[4, 13, "d", "wood", { hold: 5 }], [9, 8, "r", "wood", { hold: 4 }], [1, 0, "d", "wood", { hold: 3 }], [2, 3, "d", "wood", { open: true, hold: 3 }], [5, 13, "d", "wood", { hold: 5 }]],
  },
};
const HOLD: Record<DoorKind, number> = { gap: 0, glass: 1, wood: 3, gate: 4, steel: 7, bars: 99, vault: 99 };

/** From letters to a floor. */
export function lay(of: keyof typeof BOARDS): Laid {
  const p = BOARDS[of], w = p.rows[0].length, h = p.rows.length, keys = Object.keys(p.rooms), rooms: RoomPart[] = keys.map((k) => ({ name: p.rooms[k][0], floor: p.rooms[k][1], lit: !!p.rooms[k][2], out: false }));
  const out: Laid = {
    w, h, rooms, room: p.rows.flatMap((r) => [...r].map((k) => keys.indexOf(k))), things: p.things.map(thing), glass: [],
    doors: p.doors.map(([x, y, way, kind, o]): Door => ({ a: y * w + x, b: y * w + x + (way === "r" ? 1 : w), kind, open: kind === "gap" || !!o?.open, lock: o?.lock ?? 0, hold: o?.hold ?? HOLD[kind], gone: false })),
  };
  gridOf(out); // so a slip in the letters shows itself at once
  return out;
}
export const tile = (l: { w: number }, x: number, y: number) => y * l.w + x;
