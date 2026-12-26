// What a building's like inside, made from what it really is and how big it really is: rooms, doors and furniture for a
// chemist, a church, a police station. The same building always comes out the same. Everything stands so that nothing's
// ever cut off: a piece of furniture that would block the way is left out.
import type { Rng } from "../lineage/rng";
import { gridOf, reach, SHUT, sides, WALL } from "./floor";
import type { Door, DoorKind, Inside, PileOf, RoomPart, Thing } from "./types";

export type Layout = Pick<Inside, "w" | "h" | "room" | "rooms" | "doors" | "things" | "glass" | "round" | "stairs"> & { start: number };
/** The two strips outside: the street, and round the back. */
export const STREET = 0, ALLEY = 1;

const LOW = ["counter", "till", "crate", "desk", "table", "bed", "bench", "pew", "altar", "safe", "case", "pot", "vehicle", "sink", "rows", "bell", "battery", "font"], FLAT = ["chair", "rug", "stairs", "litter"];
/** What each good would be kept in, the likeliest first. */
const KEPT: Record<PileOf, string[]> = {
  medicine: ["cabinet", "shelf", "fridge", "rack", "counter"], filters: ["shelf", "rack", "cabinet", "crate"], food: ["fridge", "shelf", "rack", "crate", "sink", "rows", "bales", "table"], water: ["stack", "crate", "rack", "shelf", "tank"],
  timber: ["timber", "stack", "bales", "crate", "pew", "table", "bench", "desk", "shelf"], parts: ["rack", "machine", "crate", "vehicle", "shelf", "cabinet"], charge: ["battery", "rack", "machine", "cabinet"], rounds: ["locker", "cabinet", "crate", "rack"], plm: ["cabinet", "shelf", "rack"],
  papers: ["desk", "shelf", "cabinet", "case", "table"], key: ["safe", "desk", "cabinet"], implant: ["case", "cabinet", "fridge", "rack"], paper: ["desk", "counter", "table", "altar", "shelf"],
};

class Drawing {
  readonly w: number;
  readonly h: number;
  readonly top: number;
  room: number[];
  rooms: RoomPart[] = [{ name: "the street", lit: true, out: true, floor: "paving" }, { name: "round the back", lit: true, out: true, floor: "dirt" }];
  doors: Door[] = [];
  things: Thing[] = [];
  glass: number[] = [];
  round: Layout["round"] = null;
  stairs: number | null = null;
  start = 0;
  private keep = new Set<number>();

  constructor(readonly iw: number, readonly ih: number, readonly r: Rng, back: boolean) {
    this.w = iw;
    this.top = back ? 1 : 0;
    this.h = ih + 1 + this.top;
    this.room = Array(this.w * this.h).fill(-1);
    for (let x = 0; x < iw; x++) {
      this.room[(this.h - 1) * iw + x] = STREET;
      if (back) this.room[x] = ALLEY;
    }
  }
  at(x: number, y: number) {
    return (y + this.top) * this.w + x;
  }
  area(name: string, x0: number, y0: number, x1: number, y1: number, floor: string, lit = false): number {
    const id = this.rooms.length;
    this.rooms.push({ name, lit, out: false, floor });
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.room[this.at(x, y)] = id;
    return id;
  }
  /** a door between a tile and the one to its right ("r") or below it ("d") */
  door(x: number, y: number, way: "r" | "d", kind: DoorKind, lock = 0, open = false): Door {
    const a = this.at(x, y), b = way === "r" ? a + 1 : a + this.w, d: Door = { a, b, kind, open: open || kind === "gap", lock, hold: { gap: 0, glass: 1, wood: 3, gate: 4, steel: 7, bars: 99, vault: 99 }[kind], gone: false };
    this.doors.push(d);
    this.keep.add(a).add(b);
    return d;
  }
  front(x: number, kind: DoorKind, lock: number) {
    this.door(x, this.ih - 1, "d", kind, lock);
    if (!this.start) this.start = this.at(x, this.ih);
  }
  back(x: number, kind: DoorKind, lock: number) {
    if (!this.top) return;
    this.door(x, -1, "d", kind, lock);
    this.round = { front: this.start, back: this.at(x, -1) };
  }
  private whole(): boolean {
    const g = gridOf({ ...this, room: this.room.slice() }), { far } = reach(g, [this.start], (_a, b, what) => (what === WALL || g.solid[b] ? Infinity : 1));
    for (let i = 0; i < far.length; i++) if (!g.solid[i] && this.room[i] >= 0 && far[i] === Infinity && !(this.room[i] === ALLEY && !this.round)) return false;
    // and everything solid can be got at from somewhere
    for (const t of this.things) if (t.solid && !this.touched(g, t, far)) return false;
    return true;
  }
  private touched(g: ReturnType<typeof gridOf>, t: Thing, far: Float32Array) {
    for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) for (const s of sides(g, y * this.w + x)) {
      const i = y * this.w + x, what = s === i + 1 ? g.right[i] : s === i - 1 ? g.right[s] : s > i ? g.below[i] : g.below[s];
      if (what !== WALL && what !== SHUT && far[s] < Infinity) return true;
    }
    return false;
  }
  /** Put something down, if there's room for it and it doesn't cut anything off. */
  put(what: string, x: number, y: number, w = 1, h = 1): boolean {
    if (x < 0 || y < 0 || x + w > this.iw || y + h > this.ih) return false;
    const flat = FLAT.includes(what), home = this.room[this.at(x, y)];
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const t = this.at(i, j);
      if (this.room[t] !== home || (this.keep.has(t) && !flat) || this.things.some((q) => i >= q.x && i < q.x + q.w && j + this.top >= q.y && j + this.top < q.y + q.h)) return false;
    }
    this.things.push({ what, x, y: y + this.top, w, h, solid: !flat, tall: !flat && !LOW.includes(what), look: this.r.int(0, 3) });
    if (!flat && !this.whole()) {
      this.things.pop();
      return false;
    }
    return true;
  }
  /** try a few places for it */
  some(what: string, n: number, w: number, h: number, x0: number, y0: number, x1: number, y1: number) {
    for (let k = 0, put = 0; k < n * 7 && put < n; k++) if (this.put(what, this.r.int(x0, Math.max(x0, x1 - w + 1)), this.r.int(y0, Math.max(y0, y1 - h + 1)), w, h)) put++;
  }
  /** stood along a room's walls */
  round_(what: string, n: number, x0: number, y0: number, x1: number, y1: number) {
    const l: [number, number][] = [];
    for (let x = x0; x <= x1; x++) l.push([x, y0]);
    for (let y = y0 + 1; y <= y1; y++) l.push([x0, y], [x1, y]);
    for (let k = 0, put = 0; k < 30 && put < n && l.length; k++) {
      const [[x, y]] = l.splice(this.r.int(0, l.length - 1), 1);
      if (this.put(what, x, y)) put++;
    }
  }
  spill(n: number) {
    const free = this.room.map((q, i) => i).filter((i) => this.room[i] > ALLEY && !this.things.some((t) => t.solid && i % this.w >= t.x && i % this.w < t.x + t.w && ((i / this.w) | 0) >= t.y && ((i / this.w) | 0) < t.y + t.h));
    for (let k = 0; k < n && free.length; k++) this.glass.push(free.splice(this.r.int(0, free.length - 1), 1)[0]);
  }
}

// ---------------------------------------------------------------------------------------------- what's in a room
type Box = [number, number, number, number];
const FURNISH: Record<string, (d: Drawing, b: Box) => void> = {
  store(d, [x0, y0, x1, y1]) {
    // racks along the far wall and one down a side
    const wide = x1 - x0 + 1;
    for (let x = x0; x <= x1; x += 2) d.put("rack", x, y0, Math.min(2, x1 - x + 1), 1);
    if (wide > 3 && y1 - y0 > 1) d.put("rack", d.r.chance(0.5) ? x0 : x1, y0 + 1, 1, 2);
    d.some("crate", 1 + (wide > 4 ? 1 : 0), 1, 1, x0, y0 + 1, x1, y1);
  },
  office(d, [x0, y0, x1, y1]) {
    d.put("desk", d.r.int(x0, Math.max(x0, x1 - 1)), Math.min(y1, y0 + 1), 2, 1);
    d.round_("cabinet", 1 + Number(x1 - x0 > 2), x0, y0, x1, y1);
    d.some("chair", 1, 1, 1, x0, y0, x1, y1);
  },
  exam(d, [x0, y0, x1, y1]) {
    d.put("bed", d.r.chance(0.5) ? x0 : x1, y0, 1, 2);
    d.round_("cabinet", 1, x0, y0, x1, y1);
    d.round_("sink", 1, x0, y0, x1, y1);
  },
  wait(d, [x0, y0, x1, y1]) {
    d.put("bench", x0, y1, 2, 1);
    d.put("bench", x1 - 1, y1, 2, 1);
    d.round_("pot", 1, x0, y0, x1, y1);
    d.some("chair", 2, 1, 1, x0, y0, x1, y1);
  },
  kitchen(d, [x0, y0, x1, y1]) {
    d.put("fridge", x0, y0);
    d.put("sink", x0 + 1, y0, Math.max(1, Math.min(3, x1 - x0 - 1)), 1);
    d.put("fridge", x1, y0);
    if (x1 - x0 > 2 && y1 - y0 > 1) d.some("table", 1, 1, 1, x0 + 1, y0 + 1, x1 - 1, y1);
    d.round_("shelf", 1, x0, y0, x1, y1);
  },
  ward(d, [x0, y0, x1, y1]) {
    for (let y = y0 + (y1 - y0 > 6 ? 1 : 0); y <= y1; y += 2) {
      d.put("bed", x0, y, 2, 1);
      d.put("bed", x1 - 1, y, 2, 1);
    }
    d.some("cabinet", 1, 1, 1, x0 + 2, y0, x1 - 2, y1);
  },
  class(d, [x0, y0, x1, y1]) {
    for (let y = y0 + 1; y <= y1; y += 2) for (let x = x0 + 1; x < x1; x += 2) if (d.r.chance(0.86)) d.put("table", x, y);
    d.round_("shelf", 1, x0, y0, x1, y1);
    d.some("chair", 3, 1, 1, x0, y0, x1, y1);
  },
  cell(d, [x0, y0, , y1]) {
    d.put("bed", x0 + 1, y1 === y0 ? y0 : y1, 2, 1);
  },
  sit(d, [x0, y0, x1, y1]) {
    d.some("table", 1 + Math.floor(((x1 - x0) * (y1 - y0)) / 14), 1, 1, x0 + 1, y0 + 1, x1 - 1, y1);
    d.some("chair", 3, 1, 1, x0, y0, x1, y1);
    d.round_("shelf", 1, x0, y0, x1, y1);
  },
  shop(d, [x0, y0, x1, y1]) {
    d.some("case", 2, 1, 1, x0 + 1, y0, x1 - 1, y1);
    d.round_("shelf", 2, x0, y0, x1, y1);
  },
  show(d, [x0, y0, x1, y1]) {
    for (let y = y0 + 1; y <= y1; y += 2) for (let x = x0 + 1; x <= x1; x += 2) if (d.r.chance(0.6)) d.put("case", x, y);
  },
};

// ---------------------------------------------------------------------------------------------- and what sort of building
export interface Kind {
  kind: string;
  floor: string;
  lock: number;
}
const chunks = (r: Rng, rows: number): number[] => {
  // rooms three or four tiles deep down one side of a passage
  const n = Math.max(1, Math.round(rows / 3.6)), out = Array(n).fill(Math.floor(rows / n));
  for (let k = rows - out.reduce((a, b) => a + b, 0); k > 0; k--) out[r.int(0, n - 1)]++;
  return out;
};
const PLANS: Record<string, (d: Drawing, k: Kind) => void> = {
  shop(d, { kind, lock }) {
    const { iw: W, ih: H, r } = d, deep = H >= 11 ? 4 : 3, two = W >= 8, big = r.chance(0.5), s = big ? W - 3 : 3, floor = kind === "chemist" ? "tiles" : kind === "grocer" ? "stone" : "boards";
    d.area("the shop", 0, deep, W - 1, H - 1, floor, true);
    const store: Box = two ? (big ? [0, 0, s - 1, deep - 1] : [s, 0, W - 1, deep - 1]) : [0, 0, W - 1, deep - 1], side: Box | null = two ? (big ? [s, 0, W - 1, deep - 1] : [0, 0, s - 1, deep - 1]) : null;
    d.area(kind === "butcher" ? "the cold room" : kind === "baker" ? "the bakehouse" : kind === "chemist" ? "the dispensary" : "the back room", ...store, "concrete");
    if (side) d.area(r.chance(0.5) ? "the office" : "the washroom", ...side, "boards");
    d.front(Math.floor(W / 2) + r.int(-1, 1), "glass", lock);
    const door = r.int(store[0] + (store[2] - store[0] > 3 ? 1 : 0), store[2] - 1);
    d.door(door, deep - 1, "d", kind === "chemist" ? "steel" : "wood", kind === "chemist" ? 4 : r.chance(0.45) ? 2 : 0);
    if (side) d.door(r.int(side[0], side[2]), deep - 1, "d", "wood", 0, r.chance(0.3));
    d.back(r.int(store[0] + 1, store[2] - 1), "steel", lock + 1);
    const gap = door < W / 2 ? W - 1 : 0;
    d.put("counter", gap ? 0 : 1, deep + 1, W - 1, 1);
    const from = deep + 3, till = H - 2, long = till - from + 1;
    for (let x = 1; x < W - 1; x += 3) {
      if (long >= 6) {
        const a = Math.floor((long - 1) / 2);
        d.put("shelf", x, from, 1, a);
        d.put("shelf", x, from + a + 1, 1, long - a - 1);
      } else if (long >= 2) d.put("shelf", x, from, 1, long);
      else d.put("shelf", x, H - 2, 1, 1);
    }
    d.put(kind === "butcher" || kind === "grocer" ? "fridge" : "shelf", W - 1, deep + 3, 1, Math.max(1, Math.min(3, long)));
    FURNISH.store(d, store);
    if (side) FURNISH.office(d, side);
    d.spill(r.int(1, 3));
  },
  rooms(d, { kind, lock }) {
    const { iw: W, ih: H, r } = d, wide = W >= 10 ? 2 : 1, cx = Math.floor((W - wide) / 2), rows = H - 3;
    const says = ({ surgery: ["the waiting room", "exam", "the dispensary"], vet: ["the waiting room", "exam", "the dispensary"], offices: ["the front desk", "office", "the strongroom"], studio: ["the shop front", "shop", "the workshop"], museum: ["the first room", "show", "the storeroom"], hall: ["the entrance", "sit", "the kitchen"] } as Record<string, [string, string, string]>)[kind] ?? ["the entrance", "office", "the store"];
    const under = kind === "surgery" || kind === "vet" ? "tiles" : kind === "offices" || kind === "museum" ? "carpet" : "boards", role: Record<string, string[]> = { exam: ["the doctor's room", "the next room", "the little room"], office: ["an office", "the next office", "the meeting room"], shop: ["the fitting room", "the next room", "the little room"], show: ["the long room", "the next room", "the last room"], sit: ["the day room", "the side room", "the card room"] };
    d.area(says[0], 0, H - 3, W - 1, H - 1, under, true);
    d.area("the passage", cx, 0, cx + wide - 1, rows - 1, under);
    d.front(Math.min(W - 2, cx + r.int(0, 1)), "glass", lock);
    const shut = r.chance(0.6);
    for (let k = 0; k < wide; k++) d.door(cx + k, rows - 1, "d", shut ? "wood" : "gap");
    const left = chunks(r, rows), right = chunks(r, rows), rich = r.chance(0.5) ? 0 : 1;
    let named = 0;
    const boxes: [Box, string][] = [];
    [left, right].forEach((l, sideways) => {
      let y = 0;
      l.forEach((deep, k) => {
        const b: Box = sideways ? [cx + wide, y, W - 1, y + deep - 1] : [0, y, cx - 1, y + deep - 1], strong = k === 0 && sideways === rich;
        d.area(strong ? says[2] : role[says[1]][named++ % 3], ...b, strong ? "concrete" : under, !strong);
        d.door(sideways ? cx + wide - 1 : cx - 1, r.int(y, y + deep - 1), "r", strong && lock > 4 ? "steel" : "wood", strong ? Math.max(2, lock - 1) : 0, !strong && r.chance(0.3));
        boxes.push([b, strong ? (kind === "hall" ? "kitchen" : kind === "studio" ? "store" : kind === "offices" ? "strong" : "store") : says[1]]);
        y += deep;
      });
    });
    d.back(cx, "steel", lock + 1);
    d.put("counter", cx > 3 ? 1 : 0, H - 3, Math.max(2, cx - 1), 1);
    FURNISH.wait(d, [0, H - 3, W - 1, H - 1]);
    for (const [b, what] of boxes) {
      if (what === "strong") {
        d.round_("safe", 1, ...b);
        d.round_("cabinet", 2, ...b);
      } else FURNISH[what](d, b);
    }
    if (kind === "offices" || kind === "hall") d.round_("bell", 1, 0, H - 3, W - 1, H - 1);
    d.spill(r.int(0, 3));
  },
  ward(d, { kind, lock }) {
    const { iw: W, ih: H, r } = d, side = W - 3, ill = kind === "hospital";
    d.area(ill ? "the way in" : "the entrance", 0, H - 3, W - 1, H - 1, ill ? "tiles" : "boards", true);
    d.front(Math.floor(W / 2), "glass", lock);
    if (ill) {
      d.area("the ward", 0, 3, side - 1, H - 4, "tiles", true);
      const rows = chunks(r, H - 6), names = ["the dispensary", "the sluice", "the sister's office", "the linen room"];
      let y = 3;
      rows.forEach((deep, k) => {
        d.area(names[k], side, y, W - 1, y + deep - 1, "tiles", k > 0);
        d.door(side - 1, r.int(y, y + deep - 1), "r", k ? "wood" : "steel", k ? 0 : 4, k > 0 && r.chance(0.3));
        y += deep;
      });
      d.area("the theatre", 0, 0, side - 1, 2, "tiles");
      d.area("the stairs", side, 0, W - 1, 2, "concrete");
      for (const x of [2, 3]) d.door(x, 2, "d", "wood");
      d.door(side - 1, 1, "r", "wood");
      for (const x of [3, 4]) d.door(x, H - 4, "d", "wood", 0, r.chance(0.4));
      d.door(W - 2, H - 4, "d", "wood", 0);
      d.back(W - 2, "steel", lock + 2);
      d.put("stairs", W - 1, 0, 1, 2);
      FURNISH.ward(d, [0, 3, side - 1, H - 4]);
      d.put("bed", 3, 1, 2, 1);
      d.round_("cabinet", 3, 0, 0, side - 1, 2);
      y = 3;
      rows.forEach((deep, k) => {
        (k ? (k === 2 ? FURNISH.office : FURNISH.exam) : FURNISH.store)(d, [side, y, W - 1, y + deep - 1]);
        if (!k) d.round_("cabinet", 1, side, y, W - 1, y + deep - 1);
        y += deep;
      });
    } else {
      const cx = side - 1, rows = chunks(r, H - 3 - 4);
      d.area("the hall", 0, 0, cx - 1, 3, "boards", true);
      d.area("the passage", cx, 0, cx, H - 4, "boards");
      d.door(cx - 1, r.int(1, 2), "r", "wood", 0, true);
      d.door(cx, H - 4, "d", "gap");
      let y = 4;
      rows.forEach((deep, k) => {
        d.area(k ? "the next classroom" : "the classroom", 0, y, cx - 1, y + deep - 1, "boards", true);
        d.door(cx - 1, r.int(y, y + deep - 1), "r", "wood", 0, r.chance(0.3));
        y += deep;
      });
      const few = chunks(r, H - 3), names = ["the kitchen", "the staff room", "the store cupboard", "the head's office"];
      y = 0;
      few.forEach((deep, k) => {
        d.area(names[k % 4], side, y, W - 1, y + deep - 1, k ? "boards" : "tiles", k !== 2);
        d.door(cx, r.int(y, y + deep - 1), "r", "wood", k === 2 ? 3 : 0, k !== 2 && r.chance(0.3));
        y += deep;
      });
      d.back(cx, "steel", lock + 2);
      FURNISH.sit(d, [0, 0, cx - 1, 3]);
      d.put("timber", 1, 0, 3, 1);
      y = 4;
      for (const deep of rows) {
        FURNISH.class(d, [0, y, cx - 1, y + deep - 1]);
        y += deep;
      }
      y = 0;
      few.forEach((deep, k) => {
        (k === 0 ? FURNISH.kitchen : k === 2 ? FURNISH.store : FURNISH.office)(d, [side, y, W - 1, y + deep - 1]);
        y += deep;
      });
    }
    d.round_("bell", 1, 0, H - 3, W - 1, H - 1);
    FURNISH.wait(d, [0, H - 3, W - 1, H - 1]);
    d.spill(r.int(2, 5));
  },
  hall(d, { kind, lock }) {
    const { iw: W, ih: H, r } = d, deep = 4, split = W - 4, book = kind === "library";
    d.area(book ? "the reading room" : "the shop floor", 0, deep, W - 1, H - 1, book ? "carpet" : "stone", true);
    d.area(book ? "the stacks" : "the stockroom", 0, 0, split - 1, deep - 1, "concrete");
    d.area("the office", split, 0, W - 1, deep - 1, "carpet");
    d.front(Math.floor(W / 2), "glass", lock);
    d.door(r.int(1, split - 2), deep - 1, "d", "wood", 0, r.chance(0.35));
    d.door(r.int(split, W - 1), deep - 1, "d", "wood", 3);
    d.back(r.int(1, split - 2), "steel", lock + 1);
    const from = deep + 1, till = H - (book ? 5 : 4), long = till - from + 1, half = Math.floor((long - 1) / 2);
    for (let x = 1; x < W - 1; x += 3) {
      d.put("shelf", x, from, 1, half);
      d.put("shelf", x, from + half + 1, 1, long - half - 1);
    }
    if (book) d.some("table", 3, 1, 1, 1, H - 4, W - 2, H - 2);
    else {
      for (let x = 1; x < W - 1; x += 3) d.put("till", x, H - 2);
      d.put("fridge", W - 1, from, 1, half);
      d.put("fridge", W - 1, from + half + 1, 1, long - half - 1);
    }
    d.round_("bell", 1, 0, H - 2, W - 1, H - 1);
    FURNISH.store(d, [0, 0, split - 1, deep - 1]);
    d.some("stack", 1, 1, 1, 0, 1, split - 1, deep - 1);
    FURNISH.office(d, [split, 0, W - 1, deep - 1]);
    d.spill(r.int(2, 5));
  },
  shed(d, { kind, lock }) {
    const { iw: W, ih: H, r } = d, left = r.chance(0.5), o: Box = left ? [0, 0, 2, 2] : [W - 3, 0, W - 1, 2];
    d.area(kind === "farm" ? "the barn" : kind === "dock" || kind === "depot" ? "the bay" : "the shop floor", 0, 0, W - 1, H - 1, kind === "farm" ? "dirt" : "concrete", kind !== "depot");
    d.area("the office", ...o, "boards", true);
    const x = Math.floor(W / 2) - 1;
    d.front(x, "gate", lock);
    d.front(x + 1, "gate", lock);
    d.door(left ? 1 : W - 2, 2, "d", "wood", kind === "farm" ? 0 : Math.min(6, lock));
    d.back(left ? r.int(4, W - 2) : r.int(1, W - 5), "steel", lock + 1);
    FURNISH.office(d, o);
    const vehicle = kind === "depot" || kind === "dock" || (kind === "works" && r.chance(0.7)) || (kind === "farm" && r.chance(0.7));
    if (vehicle) d.some("vehicle", kind === "depot" && W > 9 ? 2 : 1, 2, 3, 1, 3, W - 2, H - 3);
    if (kind === "works" || kind === "dock") d.some("machine", W > 8 ? 2 : 1, 2, 2, 1, 3, W - 2, H - 3);
    for (let y = 3; y < H - 3; y += 4) {
      d.put("rack", 0, y, 1, 3);
      d.put("rack", W - 1, y, 1, 3);
    }
    if (kind === "tools" || kind === "works") d.some("timber", 2, 3, 1, 1, 3, W - 2, H - 3);
    if (kind === "farm") d.some("bales", 3, 2, 1, 0, 1, W - 1, H - 2);
    d.some("stack", 2, 1, 1, 1, 1, W - 2, H - 3);
    d.some("crate", 3, 1, 1, 1, 1, W - 2, H - 3);
    if (kind === "depot" || kind === "dock") d.round_("bell", 1, 0, H - 4, W - 1, H - 2);
    d.spill(r.int(0, 3));
  },
  open(d) {
    const { iw: W, ih: H } = d;
    d.area("the plots", 0, 0, W - 1, H - 1, "dirt", true);
    d.area("the hut", 0, 0, 2, 2, "boards");
    d.front(Math.floor(W / 2), "gate", 0);
    d.door(1, 2, "d", "wood", 1);
    for (let y = 1; y < H - 1; y += 2) {
      if (y > 3) d.put("rows", 1, y, 3, 1);
      d.put("rows", W - 4, y, 3, 1);
    }
    FURNISH.store(d, [0, 0, 2, 2]);
  },
  pub(d, { lock }) {
    const { iw: W, ih: H, r } = d, split = Math.max(3, Math.floor(W / 2) - 1);
    d.area("the bar", 0, 3, W - 1, H - 1, "boards", true);
    d.area("the kitchen", 0, 0, split - 1, 2, "tiles");
    d.area("the cellar", split, 0, W - 1, 2, "stone");
    d.front(Math.floor(W / 2) + r.int(-1, 1), "wood", lock);
    d.door(r.int(0, split - 1), 2, "d", "wood", 0, r.chance(0.4));
    const cellar = r.int(split, W - 2);
    d.door(cellar, 2, "d", "wood", r.chance(0.5) ? 3 : 0);
    d.back(r.int(split + 1, W - 1), "steel", lock + 1);
    if (W >= 9 && H >= 12) {
      d.area("the snug", 0, H - 4, 3, H - 1, "carpet", true);
      d.door(3, H - 2, "r", "gap");
    }
    const gap = cellar > W / 2 ? 0 : W - 1;
    d.put("counter", gap ? 0 : 1, 4, W - 1, 1);
    d.put("shelf", gap ? 0 : W - 1, 3, 1, 1);
    d.some("stack", 2, 1, 1, split, 0, W - 1, 2);
    d.some("crate", 2, 1, 1, split, 0, W - 1, 2);
    FURNISH.kitchen(d, [0, 0, split - 1, 2]);
    for (let y = 6; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 3) if (r.chance(0.75)) {
      d.put("table", x, y);
      if (r.chance(0.7)) d.put("chair", x + 1, y);
    }
    d.put("bench", W - 1, H - 4, 1, 2);
    d.spill(r.int(1, 4));
  },
  plant(d, { kind, lock }) {
    const { iw: W, ih: H, r } = d, split = W - 4;
    d.area(kind === "mast" ? "the machine room" : "the pump hall", 0, 3, W - 1, H - 1, "concrete", true);
    d.area("the control room", split, 0, W - 1, 2, "tiles");
    d.area("the store", 0, 0, split - 1, 2, "concrete");
    d.front(Math.floor(W / 2), "steel", lock);
    d.door(split + r.int(1, 2), 2, "d", "steel", Math.min(8, lock + 1));
    d.door(r.int(0, split - 1), 2, "d", "wood");
    d.back(r.int(0, split - 1), "steel", lock + 1);
    for (let y = 4; y < H - 3; y += 3) {
      d.put(kind === "water" ? "tank" : "machine", 1, y, 2, 2);
      d.put("machine", W - 3, y, 2, 2);
    }
    d.put("desk", split + 1, 0, 2, 1);
    d.round_("cabinet", 2, split, 0, W - 1, 2);
    d.round_("safe", 1, split, 0, W - 1, 2);
    FURNISH.store(d, [0, 0, split - 1, 2]);
    d.round_("battery", kind === "mast" ? 2 : 0, 0, 3, W - 1, H - 1);
    d.round_("bell", 1, 0, H - 3, W - 1, H - 1);
  },
  vault(d, { lock }) {
    const { iw: W, ih: H, r } = d, split = W - 4, front = H - 4;
    d.area("the banking hall", 0, front, W - 1, H - 1, "tiles", true);
    d.area("behind the counter", 0, 3, W - 1, front - 1, "carpet");
    d.area("the manager's office", 0, 0, split - 1, 2, "carpet", true);
    d.area("the vault", split, 0, W - 1, 2, "steel");
    d.front(Math.floor(W / 2), "steel", Math.min(6, lock));
    d.door(r.int(0, W - 1), front - 1, "d", "steel", 4);
    d.door(r.int(0, split - 1), 2, "d", "wood", 2);
    d.door(split + r.int(1, 2), 2, "d", "vault", Math.max(8, lock));
    d.back(r.int(0, split - 1), "steel", 7);
    d.put("counter", 0, front + 1, W - 2, 1);
    for (let y = 4; y < front - 1; y += 2) {
      d.put("desk", 1, y, 2, 1);
      d.put("desk", W - 3, y, 2, 1);
    }
    FURNISH.office(d, [0, 0, split - 1, 2]);
    d.put("safe", split, 0);
    d.put("safe", W - 1, 0);
    d.put("cabinet", split + 1, 0);
    d.round_("bell", 1, 0, front, W - 1, H - 1);
    d.round_("pot", 2, 0, front, W - 1, H - 1);
    d.spill(r.int(0, 2));
  },
  cells(d, { lock }) {
    const { iw: W, ih: H, r } = d, cx = 4, rows = H - 3;
    d.area("the front desk", 0, H - 3, W - 1, H - 1, "tiles", true);
    d.area("the passage", cx, 0, cx + 1, rows - 1, "concrete");
    d.front(Math.floor(W / 2), "steel", Math.min(6, lock));
    d.door(cx, rows - 1, "d", "steel", 3);
    d.door(cx + 1, rows - 1, "d", "bars", 99);
    const offices = chunks(r, rows);
    let y = 0;
    offices.forEach((deep, k) => {
      d.area(k === 0 ? "the armoury" : k === 1 ? "the sergeant's office" : "the interview room", 0, y, cx - 1, y + deep - 1, k ? "carpet" : "concrete", k > 0);
      d.door(cx - 1, r.int(y, y + deep - 1), "r", k ? "wood" : "steel", k ? 0 : 7, k > 0 && r.chance(0.3));
      y += deep;
    });
    const n = Math.floor(rows / 3);
    for (let k = 0; k < n; k++) {
      const y0 = k * 3, y1 = k === n - 1 ? rows - 1 : y0 + 2;
      d.area(["the first cell", "the second cell", "the third cell", "the last cell"][k], cx + 2, y0, W - 1, y1, "concrete");
      const at = r.int(y0, y1);
      for (let q = y0; q <= y1; q++) d.door(cx + 1, q, "r", "bars", q === at ? 5 : 99);
    }
    d.back(cx, "steel", 7);
    d.put("counter", 0, H - 2, 3, 1);
    y = 0;
    offices.forEach((deep, k) => {
      const b: Box = [0, y, cx - 1, y + deep - 1];
      if (k) FURNISH.office(d, b);
      else {
        for (let x = 0; x < cx; x++) d.put("locker", x, 0);
        d.some("crate", 2, 1, 1, 0, 1, cx - 1, deep - 1);
      }
      y += deep;
    });
    for (let k = 0; k < n; k++) FURNISH.cell(d, [cx + 2, k * 3, W - 1, k === n - 1 ? rows - 1 : k * 3 + 2]);
    d.round_("bell", 1, 0, H - 3, W - 1, H - 1);
    FURNISH.wait(d, [0, H - 3, W - 1, H - 1]);
  },
  yard(d, { lock }) {
    const { iw: W, ih: H } = d;
    d.area("the yard", 0, 0, W - 1, H - 1, "dirt", true);
    d.area("the control hut", 0, 0, 2, 2, "concrete");
    d.front(Math.floor(W / 2), "gate", lock);
    d.door(1, 2, "d", "steel", Math.min(7, lock + 1));
    d.back(W - 2, "gate", lock);
    for (let y = 1; y < H - 3; y += 3) {
      if (y > 3) d.put("mains", 1, y, 2, 2);
      d.put("mains", W - 3, y, 2, 2);
    }
    d.put("desk", 0, 0, 2, 1);
    d.put("cabinet", 2, 0);
    d.some("battery", 4, 1, 1, 0, 3, W - 1, H - 2);
    d.round_("bell", 1, 0, H - 4, W - 1, H - 2);
  },
  church(d, { lock }) {
    const { iw: W, ih: H, r } = d, mid = Math.floor(W / 2);
    d.area("the nave", 0, 0, W - 1, H - 1, "stone", true);
    d.area("the vestry", 0, 0, 2, 2, "boards", true);
    d.area("the tower", W - 3, 0, W - 1, 2, "stone");
    d.front(mid, "wood", lock);
    d.door(2, r.int(1, 2), "r", "wood", 2);
    d.door(W - 4, r.int(1, 2), "r", "wood", 0);
    d.back(1, "wood", lock + 1);
    d.put("altar", mid - 1, 1, 3, 1);
    for (let y = 5; y < H - 2; y += 2) {
      d.put("pew", 1, y, mid - 1, 1);
      d.put("pew", mid + 1, y, W - mid - 2, 1);
    }
    d.put("font", 1, H - 2);
    d.put("desk", 0, 0, 2, 1);
    d.round_("cabinet", 1, 0, 0, 2, 2);
    d.put("bell", W - 2, 0);
    d.round_("crate", 1, W - 3, 0, W - 1, 2);
    d.spill(r.int(0, 3));
  },
  /** Where another camp keeps what it's got: a long room of racks, a door with somebody on it, and beds near by. */
  keep(d, { lock }) {
    const { iw: W, ih: H, r } = d, split = 4, front = H - 5;
    d.area("their yard", 0, front, W - 1, H - 1, "dirt", true);
    d.area("the store", split, 0, W - 1, front - 1, "concrete");
    d.area("the bunks", 0, 0, split - 1, front - 1, "boards");
    d.front(Math.floor(W / 2), "gate", lock);
    d.door(split + r.int(1, W - split - 2), front - 1, "d", "steel", Math.min(6, lock + 1));
    d.door(split - 1, r.int(1, front - 2), "r", "wood", 0, r.chance(0.5));
    d.door(r.int(0, split - 1), front - 1, "d", "wood", 0, r.chance(0.5));
    d.back(split + r.int(1, W - split - 2), "steel", lock + 2);
    for (let y = 1; y < front - 1; y += 3) d.put("rack", split + 1, y, W - split - 3, 1);
    d.put("safe", W - 1, 0);
    d.some("stack", 2, 1, 1, split, 0, W - 1, front - 1);
    for (let y = 0; y < front - 1; y += 2) d.put("bed", 0, y, 2, 1);
    d.round_("cabinet", 1, 0, 0, split - 1, front - 1);
    d.some("crate", 3, 1, 1, 0, front, W - 1, H - 2);
    d.some("bench", 1, 2, 1, 0, front, W - 1, H - 2);
    d.round_("bell", 1, 0, front, W - 1, H - 1);
  },
};

/** How big a floor to make of a building so many metres long and wide: all of a small one, a good part of a big one. */
export const sizeOf = (long: number, wide: number): [number, number] => [Math.max(7, Math.min(11, Math.round(Math.min(long, wide) * 0.92))), Math.max(9, Math.min(15, Math.round(Math.max(long, wide) * 0.92)))];

export function layOut(k: Kind, long: number, wide: number, r: Rng): Layout {
  let [iw, ih] = sizeOf(long, wide);
  if (k.floor === "ward" || k.floor === "cells" || k.floor === "keep") iw = 11;
  if (k.floor === "ward") ih = 15;
  if (k.floor === "church" || k.floor === "cells") ih = Math.max(13, ih);
  if (k.floor === "church") iw = Math.max(9, iw) - (Math.max(9, iw) % 2 ? 0 : 1);
  if (k.floor === "yard" || k.floor === "open") [iw, ih] = [9, 11];
  if (k.floor === "keep") ih = 14;
  if (k.floor === "hall") [iw, ih] = [11, Math.max(13, ih)];
  const d = new Drawing(iw, ih, r, k.floor !== "open" && (k.floor === "keep" || iw * ih > 63));
  (PLANS[k.floor] ?? PLANS.shed)(d, k);
  return { w: d.w, h: d.h, room: d.room, rooms: d.rooms, doors: d.doors, things: d.things, glass: d.glass, round: d.round, stairs: d.stairs ?? stairsOf(d), start: d.start };
}
/** Where the rest of the building lets in: the foot of the stairs, or a tile at the far end. */
function stairsOf(d: Drawing): number | null {
  const t = d.things.find((q) => q.what === "stairs");
  return t ? (t.y + t.h - 1) * d.w + t.x : null;
}

/** Everywhere something could be kept, the best places for it first and the furthest in before the rest. `first`: the
 *  room anything goes in while there's space. */
const HOLDS = new Set(Object.values(KEPT).flat());
/** Is it the sort of thing anything's ever kept on, or in? */
export const holds = (what: string) => HOLDS.has(what as never);
export function spots(l: Layout, of: PileOf, used: ReadonlySet<number>, first?: string): { at: number; on: number }[] {
  const g = gridOf(l), { far } = reach(g, [l.start], (_a, b, what) => (what === WALL || (g.solid[b] && b !== l.start) ? Infinity : what === SHUT ? 4 : 1)), out: { at: number; on: number; worth: number }[] = [];
  l.things.forEach((t, on) => {
    const like = KEPT[of].indexOf(t.what);
    if (like < 0) return;
    for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) {
      const at = y * l.w + x;
      if (used.has(at)) continue;
      let near = Infinity;
      for (const s of sides(g, at)) {
        const what = s === at + 1 ? g.right[at] : s === at - 1 ? g.right[s] : s > at ? g.below[at] : g.below[s];
        if (what !== WALL && what !== SHUT) near = Math.min(near, far[s]);
      }
      if (near < Infinity) out.push({ at, on, worth: near - like * 5 + (first && l.rooms[l.room[at]]?.name === first ? 40 : 0) });
    }
  });
  return out.sort((a, b) => b.worth - a.worth || a.at - b.at).map(({ at, on }) => ({ at, on }));
}
export const FLOORS = Object.keys(PLANS);
