// The floor of a building, drawn: one solid slab, plain floors, walls with their faces hanging down over the tile below
// (the same lift as the town map), and furniture standing up off it. Hard steps of light, every shadow the next colour
// down, no noise. Sketches to a plan, to be drawn properly later (docs/TODO.md). Pure pixels: the board puts them up.
import { Art, blank, type Pixels } from "../art/pixels";
import { col, darker } from "../map/palette";
import { doorIs } from "./floor";
import type { Door, Inside, Pile, Thing } from "./types";

/** Art pixels to a tile, and round the edge of the whole slab. */
export const T = 20, EDGE = 7, TOP = 9, DEEP = 7;
const FACE = 9, LOW = 8, TALL = 16;
export type Plan = Pick<Inside, "w" | "h" | "room" | "rooms" | "doors" | "things" | "glass" | "dark" | "kind">;
export interface Sprite {
  art: Pixels;
  /** its top left corner on the slab, and the row its foot stands on, which is what decides who's in front of whom */
  x: number;
  y: number;
  foot: number;
}
export const sizeOf = (p: Pick<Plan, "w" | "h">) => ({ w: p.w * T + EDGE * 2, h: p.h * T + TOP + DEEP });
/** Where a tile's top left corner is on the slab. */
export const corner = (w: number, t: number): [number, number] => [EDGE + (t % w) * T, TOP + ((t / w) | 0) * T];

// ------------------------------------------------------------------------------------------ what's underfoot
type Under = (x: number, y: number) => number;
const c = (n: string) => col(n);
/** Each worked out from where it is on the whole slab, so rooms run on into each other without a seam. */
const FLOORS: Record<string, Under> = {
  boards: (x, y) => {
    const row = Math.floor(y / 5), end = (x + (row % 3) * 23) % 61 === 0;
    return y % 5 === 4 || end ? c("wood:1") : row % 4 === 1 ? c("wood:3") : c("wood:2");
  },
  tiles: (x, y) => ((Math.floor(x / 10) + Math.floor(y / 10)) % 2 ? c("dust:3") : c("dust:4")),
  stone: (x, y) => {
    const row = Math.floor(y / 10);
    return y % 10 === 9 || (x + (row % 2) * 10) % 20 === 19 ? c("sand:0") : (row * 7 + Math.floor((x + (row % 2) * 10) / 20) * 5) % 6 === 0 ? c("sand:2") : c("sand:1");
  },
  carpet: (x, y) => ((x + y) % 10 === 0 && (x - y + 400) % 10 === 0 ? c("brick:2") : c("brick:1")),
  concrete: (x, y) => (x % 40 === 39 || y % 40 === 39 ? c("dust:1") : c("dust:2")),
  steel: (x, y) => (x % 20 === 19 || y % 20 === 19 ? c("ink:3") : (x % 10 === 4 && y % 10 === 4 ? c("dust:2") : c("dust:1"))),
  dirt: (x, y) => ((x * 7 + y * 13) % 97 === 3 || (x * 5 + y * 11) % 83 === 7 ? c("sand:0") : c("sand:1")),
  // tar, a crack across it every so often, and what's left of the line down the middle
  road: (x, y) => (x >= 116 && x < 118 && y % 28 < 14 ? c("dust:4") : (x + Math.floor(y / 53) * 31) % 97 === Math.floor((y % 53) / 9) ? c("ink:3") : (y + 20) % 61 === 0 && (x >> 4) % 3 ? c("ink:3") : c("dust:1")),
  paving: (x, y) => (y % 10 === 9 || (x + (Math.floor(y / 10) % 2) * 10) % 20 === 19 ? c("dust:1") : c("dust:2")),
};
/** A room's walls, face on: what they're made of, the skirting, and the top edge that catches the light. */
const WALLS: Record<string, [string, string, string]> = { boards: ["sand:3", "wood:2", "sand:4"], tiles: ["dust:4", "dust:2", "dust:5"], stone: ["sand:2", "sand:1", "sand:3"], carpet: ["sand:3", "brick:0", "sand:4"], concrete: ["dust:3", "dust:1", "dust:4"], steel: ["dust:2", "ink:3", "dust:3"], dirt: ["wood:2", "wood:1", "wood:3"], paving: ["brick:3", "brick:1", "brick:4"], road: ["brick:3", "brick:1", "brick:4"] };

// ------------------------------------------------------------------------------------------ the slab itself
const yard = (p: Plan, room: number) => p.rooms[room]?.floor === "dirt" && !p.rooms[room].out && p.kind !== "shed";
/** A fence rather than a wall: between the street and somebody's yard. */
const fenced = (p: Plan, a: number, b: number) => (yard(p, a) && (b < 0 || p.rooms[b].out)) || (yard(p, b) && (a < 0 || p.rooms[a].out));

/** Everything flat, and the walls: floors, shadows, doorways. Figures and furniture go on top. */
export function paintFloor(p: Plan): Art {
  const { w: W, h: H } = sizeOf(p), a = new Art(W, H), room = (x: number, y: number) => (x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : p.room[y * p.w + x]);
  // the slab: a dark edge all round, and its thickness along the bottom
  a.shape(1, 1, W - 2, H - 2, c("ink:0"), [4, 2, 1, 1]);
  a.shape(2, 2, W - 4, H - 5, c("dust:1"), [4, 2, 1, 1]);
  a.rect(5, H - 6, W - 10, 3, c("dust:0"));
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const q = p.rooms[room(x, y)] ?? p.rooms[0], under = FLOORS[q.floor] ?? FLOORS.concrete;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) a.px[(TOP + y * T + j) * W + EDGE + x * T + i] = under(x * T + i, y * T + j);
  }
  // out to the slab's own edge
  for (let y = TOP; y < H - DEEP; y++) for (let k = 3; k < EDGE; k++) {
    a.px[y * W + k] = a.px[y * W + EDGE + (k % 3)];
    a.px[y * W + W - 1 - k] = a.px[y * W + W - 1 - EDGE - (k % 3)];
  }
  // shadows lie on the floor under every wall, and along the right of the upright ones
  const dim = (x: number, y: number, w: number, h: number) => a.shade(x, y, w, h);
  for (const t of p.things) if (t.solid) dim(EDGE + t.x * T + 4, TOP + t.y * T + 8, t.w * T - 2, t.h * T - 8);
  const doorOf = (i: number, right: boolean) => p.doors.find((d) => d.a === i && (d.b === i + 1) === right && (right || d.b === i + p.w));
  const flat: { x: number; y: number; a: number; b: number }[] = [], up: { x: number; y: number; a: number; b: number }[] = [];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const q = room(x, y);
    if (y < p.h - 1 && room(x, y + 1) !== q) flat.push({ x, y, a: q, b: room(x, y + 1) });
    if (x < p.w - 1 && room(x + 1, y) !== q) up.push({ x, y, a: q, b: room(x + 1, y) });
  }
  const outer = (y: number) => !p.rooms[room(0, y)]?.out;
  for (const f of flat) if (!fenced(p, f.a, f.b)) dim(EDGE + f.x * T, TOP + (f.y + 1) * T + FACE, T, 4);
  for (const u of up) if (!fenced(p, u.a, u.b)) dim(EDGE + (u.x + 1) * T + 2, TOP + u.y * T, 3, T);
  // a back wall right along the top, where there's no way round
  if (!p.rooms[room(0, 0)].out) for (let x = 0; x < p.w; x++) face(a, p, EDGE + x * T, TOP - 1, T, room(x, 0), fenced(p, -1, room(x, 0)));
  // upright walls first, then the ones across, whose faces hang down over their feet
  const [side, , lit] = WALLS.paving, sideOf = (y: number, x: number) => (fenced(p, -1, room(x, y)) ? "fence" : "wall");
  for (let y = 0; y < p.h; y++) if (outer(y)) for (const x of [0, p.w - 1]) {
    const X = x ? W - EDGE - 1 : EDGE - 4;
    if (sideOf(y, x) === "fence") post(a, x ? W - EDGE : EDGE - 2, TOP + y * T, T);
    else {
      a.rect(X, TOP + y * T, 5, T, c(side));
      a.rect(X, TOP + y * T, 1, T, c(lit));
      a.rect(X + 4, TOP + y * T, 1, T, c("brick:2"));
      if (!x) dim(X + 5, TOP + y * T, 3, T);
    }
  }
  for (const u of up) {
    const X = EDGE + (u.x + 1) * T - 2, Y = TOP + u.y * T, d = doorOf(u.y * p.w + u.x, true), [, , top] = WALLS[p.rooms[u.a].floor] ?? WALLS.concrete;
    if (fenced(p, u.a, u.b)) {
      if (!d) post(a, X + 1, Y, T);
      continue;
    }
    const wall = (y: number, h: number) => {
      a.rect(X, y, 4, h, c(top));
      a.rect(X, y, 1, h, c("ink:3"));
      a.rect(X + 3, y, 1, h, darker(c(top)));
    };
    if (!d) wall(Y, T);
    else {
      wall(Y, 4);
      wall(Y + T - 3, 3);
      upright(a, d, X, Y + 4);
    }
  }
  for (const f of flat) {
    const X = EDGE + f.x * T, Y = TOP + (f.y + 1) * T - 2, d = doorOf(f.y * p.w + f.x, false), fence = fenced(p, f.a, f.b);
    if (!d) face(a, p, X, Y, T, f.b, fence, p.rooms[f.b].out);
    else {
      face(a, p, X, Y, 3, f.b, fence, p.rooms[f.b].out);
      face(a, p, X + T - 3, Y, 3, f.b, fence, p.rooms[f.b].out);
      across(a, d, X + 3, Y, p, f.b);
    }
  }
  // the ends of walls that stop at a corner, closed off
  for (const t of p.glass) {
    const [x, y] = corner(p.w, t);
    for (const [i, j, k] of [[4, 11, 3], [7, 9, 4], [11, 13, 4], [14, 10, 3], [9, 15, 3], [6, 13, 2], [13, 7, 2]] as const) {
      a.rect(x + i, y + j, k > 3 ? 2 : 1, 1, c(k === 4 ? "sea:5" : "dust:5"));
      a.dot(x + i + 1, y + j + 1, c("ink:3"));
    }
  }
  return a;
}
/** A stretch of wall across: a lit top edge, and its face below it, hanging over the tile underneath. */
function face(a: Art, p: Plan, x: number, y: number, w: number, below: number, fence: boolean, street = false) {
  if (fence) {
    a.rect(x, y + 1, w, 1, c("dust:4"));
    for (let i = 0; i < w; i++) for (let j = 2; j < 9; j++) if ((x + i + j) % 4 === 0 || (x + i - j + 400) % 4 === 0) a.dot(x + i, y + j, c("dust:3"));
    a.rect(x, y + 9, w, 1, c("dust:1"));
    if (w > 6) a.rect(x + 9, y, 2, 11, c("dust:1"));
    return;
  }
  const [mid, foot, top] = street ? WALLS.paving : (WALLS[p.rooms[below]?.floor ?? "concrete"] ?? WALLS.concrete);
  a.rect(x, y - 1, w, 1, c("ink:3"));
  a.rect(x, y, w, 3, c(top));
  a.rect(x, y + 3, w, 1, darker(c(mid)));
  a.rect(x, y + 4, w, FACE - 3, c(mid));
  a.rect(x, y + FACE + 1, w, 2, c(foot));
  if (street) for (let j = 0; j < 3; j++) for (let i = 0; i < w; i++) if ((x + i + j * 3) % 6 === 0) a.dot(x + i, y + 5 + j * 2, c("brick:2"));
}
function post(a: Art, x: number, y: number, h: number) {
  a.rect(x, y, 1, h, c("dust:3"));
  a.rect(x + 1, y, 1, h, c("dust:1"));
  a.rect(x - 1, y + 8, 3, 3, c("dust:1"));
}
const LEAF: Record<Door["kind"], [string, string, string]> = { gap: ["ink:1", "ink:1", "ink:1"], wood: ["wood:3", "wood:1", "gold:3"], steel: ["dust:2", "dust:0", "dust:4"], glass: ["sea:3", "wood:1", "gold:3"], bars: ["ink:1", "dust:4", "dust:5"], vault: ["dust:3", "ink:3", "gold:2"], gate: ["dust:2", "dust:0", "dust:4"] };
/** A doorway in a wall across, 14 wide: shut, open, or gone. */
function across(a: Art, d: Door, x: number, y: number, p: Plan, below: number) {
  const w = T - 6, [leaf, edge, knob] = LEAF[d.kind], under = FLOORS[p.rooms[below].floor] ?? FLOORS.concrete;
  // the floor runs through under it
  for (let j = -1; j < FACE + 3; j++) for (let i = 0; i < w; i++) a.dot(x + i, y + j, darker(under(x + i - EDGE, y + j - TOP)));
  a.rect(x - 1, y - 1, 1, FACE + 4, c("ink:3"));
  a.rect(x + w, y - 1, 1, FACE + 4, c("ink:3"));
  if (d.kind === "bars") {
    a.rect(x, y, w, 1, c("dust:4"));
    if (!doorIs(d)) for (let i = 1; i < w; i += 3) a.rect(x + i, y, 1, FACE + 3, c("dust:4"));
    if (!doorIs(d)) a.rect(x, y + FACE + 2, w, 1, c("dust:2"));
    if (d.lock && d.lock < 90) a.rect(x + 6, y + 5, 3, 3, c("gold:2"));
    return;
  }
  if (d.gone || d.kind === "gap") {
    if (d.gone) {
      // splinters
      a.rect(x + 1, y + 6, 5, 2, c(leaf));
      a.rect(x + 6, y + 9, 6, 2, c(edge));
    }
    return;
  }
  if (d.open) {
    // the leaf, swung back against the wall
    a.rect(x, y, 3, FACE + 5, c(edge));
    a.rect(x, y, 2, FACE + 4, c(leaf));
    return;
  }
  a.rect(x, y - 1, w, 2, c(edge));
  a.rect(x, y + 1, w, FACE + 2, c(leaf));
  a.rect(x, y + FACE + 2, w, 1, c(edge));
  if (d.kind === "vault") {
    a.disc(x + 7, y + 6, 3, c("dust:1"));
    a.disc(x + 7, y + 6, 1, c(knob));
    for (const [i, j] of [[7, 2], [7, 10], [3, 6], [11, 6]]) a.dot(x + i, y + j, c("dust:5"));
    return;
  }
  if (d.kind === "wood") for (const i of [4, 9]) a.rect(x + i, y + 2, 1, FACE, c(edge));
  if (d.kind === "gate") for (let i = 0; i < w; i++) for (let j = 2; j < FACE + 2; j++) if ((i + j) % 4 === 0) a.dot(x + i, y + j, c(edge));
  if (d.kind === "glass") {
    a.rect(x + 6, y + 1, 2, FACE + 2, c(edge));
    a.rect(x + 2, y + 3, 1, 4, c("sea:5"));
    a.rect(x + 10, y + 3, 1, 4, c("sea:5"));
  }
  if (d.kind === "steel") a.rect(x + 2, y + 3, w - 4, 1, c("dust:3"));
  if (d.lock) lock(a, x + w - 5, y + 5);
  else a.rect(x + w - 4, y + 6, 2, 1, c(knob));
}
/** A doorway in an upright wall, 13 tall. */
function upright(a: Art, d: Door, x: number, y: number) {
  const h = T - 7, [leaf, edge, knob] = LEAF[d.kind];
  if (d.kind === "bars") {
    for (let j = 0; j < h; j += 3) a.rect(x, y + j, 4, 1, c(doorIs(d) ? "dust:1" : "dust:4"));
    if (d.lock && d.lock < 90) a.rect(x, y + 5, 3, 3, c("gold:2"));
    return;
  }
  if (d.gone || d.kind === "gap") return;
  if (d.open) {
    a.rect(x + 3, y, T - 9, 3, c(edge));
    a.rect(x + 3, y, T - 9, 2, c(leaf));
    return;
  }
  a.rect(x, y, 4, h, c(edge));
  a.rect(x + 1, y, 2, h, c(leaf));
  if (d.lock) lock(a, x, y + 5);
  else a.rect(x + 1, y + h - 4, 2, 1, c(knob));
}
/** A padlock, hung on the door itself. */
function lock(a: Art, x: number, y: number) {
  a.rect(x, y, 3, 1, c("dust:5"));
  a.rect(x - 0, y + 1, 1, 1, c("dust:5"));
  a.rect(x + 2, y + 1, 1, 1, c("dust:5"));
  a.rect(x - 1, y + 2, 5, 4, c("ink:1"));
  a.rect(x, y + 2, 3, 3, c("gold:3"));
  a.dot(x + 1, y + 3, c("gold:0"));
}

// ------------------------------------------------------------------------------------------ what stands on it
interface Make {
  tall: number;
  top(a: Art, x: number, y: number, w: number, d: number, t: Thing): void;
  front(a: Art, x: number, y: number, w: number, h: number, t: Thing): void;
}
const plain = (top: string, lit: string) => (a: Art, x: number, y: number, w: number, d: number) => {
  a.rect(x, y, w, d, c(top));
  a.rect(x, y, w, 1, c(lit));
};
const slats = (mid: string, dark: string, every: number) => (a: Art, x: number, y: number, w: number, h: number) => {
  a.rect(x, y, w, h, c(mid));
  for (let i = every - 1; i < w; i += every) a.rect(x + i, y, 1, h, c(dark));
};
/** Three shelves seen face on, with what nobody wanted left on them. */
const shelves = (frame: string, gap: string, bits: readonly string[]) => (a: Art, x: number, y: number, w: number, h: number, t: Thing) => {
  a.rect(x, y, w, h, c(gap));
  for (const j of [0, 5, 10]) a.rect(x, y + j, w, 1, c(frame));
  a.rect(x, y, 1, h, c(frame));
  a.rect(x + w - 1, y, 1, h, c(frame));
  a.rect(x, y + h - 1, w, 1, c(frame));
  for (let k = 0; k * 5 < w - 4; k++) {
    const n = (k * 7 + t.look * 3 + t.x + t.y * 2) % 5, row = [1, 6, 11][n % 3];
    if (n < 3) a.rect(x + 2 + k * 5, y + row + 1, n === 1 ? 3 : 2, Math.min(3, h - row - 2), c(bits[(k + t.look) % bits.length]));
  }
};
/** The same from above, when they run away from you: a board down the middle, and what's left along either side. */
const aisle = (mid: string, lit: string, dark: string, bits: readonly string[]) => (a: Art, x: number, y: number, w: number, d: number, t: Thing) => {
  plain(mid, lit)(a, x, y, w, d);
  if (d < 20) return;
  a.rect(x + (w >> 1) - 1, y + 1, 2, d - 1, c(dark));
  a.rect(x + 4, y + 1, 1, d - 1, c(dark));
  a.rect(x + w - 5, y + 1, 1, d - 1, c(dark));
  for (let k = 0; k * 7 < d - 8; k++) for (const s of [0, 1]) {
    const n = (k * 5 + s * 3 + t.look + t.x * 2 + t.y) % 5;
    if (n < 2) a.rect(s ? x + w - 3 : x + 1, y + 3 + k * 7, 2, 3 + n, c(bits[(k + s + t.look) % bits.length]));
  }
};
const MAKE: Record<string, Make> = {
  shelf: { tall: TALL, top: aisle("wood:3", "wood:4", "wood:2", ["rust:2", "sand:2", "sea:3", "dust:3"]), front: shelves("wood:3", "ink:2", ["rust:2", "sand:2", "sea:3", "dust:3"]) },
  rack: { tall: TALL, top: aisle("dust:3", "dust:4", "dust:1", ["wood:3", "wood:2", "dust:4", "sand:2"]), front: shelves("dust:3", "ink:3", ["wood:3", "wood:2", "dust:4", "sand:2"]) },
  cabinet: { tall: TALL - 2, top: plain("dust:4", "dust:5"), front(a, x, y, w, h) { a.rect(x, y, w, h, c("dust:3")); a.rect(x + (w >> 1), y, 1, h, c("dust:1")); a.rect(x + (w >> 1) - 2, y + 5, 1, 3, c("ink:3")); a.rect(x + (w >> 1) + 2, y + 5, 1, 3, c("ink:3")); a.rect(x, y + h - 1, w, 1, c("dust:1")); } },
  locker: { tall: TALL, top: plain("sea:3", "sea:4"), front(a, x, y, w, h) { a.rect(x, y, w, h, c("sea:2")); for (let i = 0; i < w; i += 8) { a.rect(x + i, y, 1, h, c("sea:0")); a.rect(x + i + 2, y + 2, 4, 1, c("sea:1")); a.rect(x + i + 2, y + 4, 4, 1, c("sea:1")); a.rect(x + i + 5, y + 8, 1, 2, c("dust:4")); } } },
  fridge: { tall: TALL, top: plain("dust:4", "dust:5"), front(a, x, y, w, h) { a.rect(x, y, w, h, c("dust:4")); a.rect(x, y + 5, w, 1, c("dust:2")); a.rect(x + 2, y + 2, 1, 2, c("dust:1")); a.rect(x + 2, y + 8, 1, 4, c("dust:1")); a.rect(x + w - 2, y, 2, h, c("dust:3")); } },
  counter: { tall: LOW, top: plain("wood:3", "wood:4"), front(a, x, y, w, h) { slats("wood:2", "wood:1", 10)(a, x, y, w, h); a.rect(x, y, w, 1, c("wood:1")); } },
  till: { tall: LOW - 1, top(a, x, y, w, d) { plain("ink:3", "dust:0")(a, x, y, w, d); a.rect(x + 3, y + 1, 8, 5, c("dust:3")); a.rect(x + 4, y + 2, 6, 2, c("sea:1")); }, front: slats("dust:2", "dust:1", 8) },
  crate: { tall: LOW + 1, top(a, x, y, w, d) { plain("wood:3", "wood:4")(a, x, y, w, d); for (let j = 3; j < d; j += 4) a.rect(x, y + j, w, 1, c("wood:2")); }, front(a, x, y, w, h) { a.rect(x, y, w, h, c("wood:2")); a.rect(x, y + 4, w, 1, c("wood:1")); a.rect(x, y, 2, h, c("wood:3")); a.rect(x + w - 2, y, 2, h, c("wood:3")); } },
  desk: { tall: LOW - 1, top(a, x, y, w, d, t) { plain("wood:3", "wood:4")(a, x, y, w, d); a.rect(x + 3, y + 2, 6, 5, c("dust:5")); a.rect(x + 4, y + 4, 4, 1, c("dust:3")); if (w > 20) { a.rect(x + w - 12, y - 4, 8, 7, c("ink:1")); a.rect(x + w - 11, y - 3, 6, 5, c(t.look % 2 ? "ink:3" : "dust:0")); } }, front(a, x, y, w, h) { a.rect(x, y, w, h, c("wood:1")); a.rect(x, y, 4, h, c("wood:2")); a.rect(x + w - 4, y, 4, h, c("wood:2")); } },
  table: { tall: LOW - 2, top(a, x, y, w, d, t) { a.shape(x, y, w, d, c("wood:4"), [2, 1]); a.rect(x + 2, y, w - 4, 1, c("sand:2")); if (t.look % 3 === 0) a.rect(x + 5, y + 3, 3, 3, c("dust:4")); }, front(a, x, y, w, h) { a.rect(x + 1, y, w - 2, 2, c("wood:2")); a.rect(x + 2, y + 2, 2, h - 2, c("wood:1")); a.rect(x + w - 4, y + 2, 2, h - 2, c("wood:1")); } },
  bed: { tall: 5, top(a, x, y, w, d, t) { const [m, e] = [["sand:2", "sand:1"], ["brick:3", "brick:2"], ["sea:4", "sea:3"], ["dust:3", "dust:2"]][t.look % 4]; a.rect(x, y, w, d, c("dust:4")); if (w > d) { a.rect(x, y, 8, d, c("dust:5")); a.rect(x + 14, y, w - 14, d, c(m)); a.rect(x + 14, y, 1, d, c(e)); } else { a.rect(x, y, w, 7, c("dust:5")); a.rect(x, y + 13, w, d - 13, c(m)); a.rect(x, y + 13, w, 1, c(e)); } }, front(a, x, y, w, h) { a.rect(x, y, w, 2, c("dust:2")); a.rect(x + 1, y + 2, 2, h - 2, c("dust:1")); a.rect(x + w - 3, y + 2, 2, h - 2, c("dust:1")); } },
  bench: { tall: 6, top: plain("wood:3", "wood:4"), front(a, x, y, w, h) { a.rect(x, y, w, 2, c("wood:2")); a.rect(x + 2, y + 2, 2, h - 2, c("wood:0")); a.rect(x + w - 4, y + 2, 2, h - 2, c("wood:0")); } },
  pew: { tall: 10, top: plain("wood:2", "wood:4"), front(a, x, y, w, h) { a.rect(x, y, w, h, c("wood:1")); for (let i = 6; i < w; i += 9) a.rect(x + i, y + 2, 1, h - 3, c("wood:0")); a.rect(x, y, w, 1, c("wood:3")); } },
  altar: { tall: LOW + 1, top(a, x, y, w, d) { plain("sand:4", "sand:4")(a, x, y, w, d); for (const i of [6, w - 8]) { a.rect(x + i, y - 5, 2, 7, c("sand:3")); a.rect(x + i, y - 6, 2, 1, c("gold:3")); } }, front(a, x, y, w, h) { a.rect(x, y, w, h, c("wood:2")); a.rect(x + (w >> 1) - 7, y, 14, h - 1, c("sand:3")); a.rect(x + (w >> 1) - 1, y + 1, 2, 6, c("gold:2")); a.rect(x + (w >> 1) - 3, y + 3, 6, 1, c("gold:2")); } },
  safe: { tall: LOW + 3, top: plain("dust:1", "dust:2"), front(a, x, y, w, h) { a.rect(x, y, w, h, c("ink:3")); a.rect(x + 2, y + 2, w - 4, h - 4, c("dust:0")); a.disc(x + (w >> 1), y + 5, 2, c("dust:4")); a.dot(x + (w >> 1), y + 5, c("ink:1")); } },
  case: { tall: LOW, top(a, x, y, w, d) { a.rect(x, y, w, d, c("sea:4")); a.rect(x, y, w, 1, c("sea:5")); a.rect(x + 3, y + 3, 4, 3, c("dust:4")); a.rect(x + 9, y + 5, 3, 2, c("dust:3")); }, front(a, x, y, w, h) { a.rect(x, y, w, 3, c("sea:3")); a.rect(x, y + 3, w, h - 3, c("wood:2")); } },
  pot: { tall: 7, top(a, x, y, w, d) { a.shape(x + 3, y + 2, w - 6, d - 2, c("rust:3"), [1]); a.rect(x + 5, y + 3, w - 10, 2, c("wood:0")); for (const [i, j] of [[7, -6], [5, -3], [9, -4], [7, -2], [10, -1], [4, 0], [7, 1]]) a.rect(x + i, y + j, 2, 3, c(j < -3 ? "olive:2" : "olive:1")); }, front(a, x, y, w, h) { a.rect(x + 4, y, w - 8, h, c("rust:2")); a.rect(x + 3, y, w - 6, 1, c("rust:3")); } },
  sink: { tall: LOW, top(a, x, y, w, d) { plain("dust:4", "dust:5")(a, x, y, w, d); a.rect(x + 3, y + 2, 9, 5, c("denim:1")); a.rect(x + 7, y - 2, 1, 5, c("dust:2")); }, front: slats("dust:3", "dust:1", 9) },
  rows: { tall: 3, top(a, x, y, w, d) { a.rect(x, y, w, d, c("wood:1")); for (let i = 3; i < w - 3; i += 6) for (const j of [2, 8]) if (j < d - 2) { a.rect(x + i, y + j, 3, 2, c("olive:2")); a.dot(x + i + 1, y + j - 1, c("olive:3")); } }, front: slats("wood:2", "wood:1", 12) },
  bell: { tall: 12, top(a, x, y, w, d) { a.rect(x + 6, y + 2, w - 12, d - 2, c("wood:2")); a.disc(x + (w >> 1), y - 1, 4, c("gold:2")); a.disc(x + (w >> 1), y - 2, 2, c("gold:3")); a.dot(x + (w >> 1), y + 4, c("gold:4")); }, front(a, x, y, w, h) { a.rect(x + 6, y, w - 12, h, c("wood:1")); a.rect(x + 5, y + h - 2, w - 10, 2, c("wood:2")); } },
  battery: { tall: LOW + 2, top: plain("dust:2", "dust:3"), front(a, x, y, w, h) { a.rect(x, y, w, h, c("dust:1")); a.rect(x + 2, y + 2, w - 4, 1, c("ink:2")); a.rect(x + 2, y + 5, 3, 2, c("cyan:1")); a.rect(x + 7, y + 5, 3, 2, c("cyan:1")); } },
  font: { tall: LOW + 1, top(a, x, y, w, d) { a.shape(x + 1, y, w - 2, d, c("sand:3"), [2, 1]); a.shape(x + 4, y + 2, w - 8, d - 4, c("denim:1"), [1]); }, front(a, x, y, w, h) { a.rect(x + 3, y, w - 6, 3, c("sand:2")); a.rect(x + 5, y + 3, w - 10, h - 3, c("sand:1")); } },
  stack: { tall: 13, top(a, x, y, w, d) { a.rect(x, y, w, d, c("denim:3")); for (let i = 4; i < w; i += 5) a.rect(x + i, y, 1, d, c("denim:2")); }, front(a, x, y, w, h) { a.rect(x, y, w, h - 3, c("denim:2")); a.rect(x, y + 4, w, 1, c("denim:1")); for (let i = 4; i < w; i += 5) a.rect(x + i, y, 1, h - 3, c("denim:1")); a.rect(x, y + h - 3, w, 3, c("wood:2")); a.rect(x + 3, y + h - 2, w - 6, 2, c("ink:2")); } },
  timber: { tall: 10, top(a, x, y, w, d) { a.rect(x, y, w, d, c("wood:4")); for (let j = 2; j < d; j += 3) a.rect(x, y + j, w, 1, c("wood:3")); a.rect(x + (w >> 1), y, 1, d, c("wood:3")); }, front(a, x, y, w, h) { for (let j = 0; j < h; j++) a.rect(x, y + j, w, 1, c(j % 3 === 2 ? "wood:1" : j % 3 ? "wood:2" : "wood:3")); a.rect(x + 6, y, 2, h, c("wood:0")); a.rect(x + w - 8, y, 2, h, c("wood:0")); } },
  bales: { tall: 12, top(a, x, y, w, d) { a.rect(x, y, w, d, c("sand:3")); for (let i = 3; i < w; i += 5) a.rect(x + i, y + (i % 2), 3, 1, c("sand:4")); a.rect(x + (w >> 1), y, 1, d, c("sand:1")); }, front(a, x, y, w, h) { a.rect(x, y, w, h, c("sand:2")); a.rect(x, y + 3, w, 1, c("sand:1")); a.rect(x, y + 8, w, 1, c("sand:1")); a.rect(x + (w >> 1), y, 1, h, c("sand:0")); } },
  machine: { tall: 18, top(a, x, y, w, d) { plain("sea:3", "sea:4")(a, x, y, w, d); a.disc(x + 10, y + (d >> 1), 5, c("sea:2")); a.disc(x + 10, y + (d >> 1), 2, c("dust:3")); a.rect(x + w - 12, y + 3, 7, d - 6, c("sea:2")); a.rect(x + w - 10, y - 5, 3, 9, c("dust:3")); }, front(a, x, y, w, h) { a.rect(x, y, w, h, c("sea:2")); a.rect(x, y + h - 2, w, 2, c("sea:0")); a.rect(x + 4, y + 4, 10, 7, c("dust:1")); a.rect(x + 5, y + 5, 4, 2, c("dust:4")); a.rect(x + 20, y + 3, 1, h - 5, c("sea:1")); a.rect(x + 24, y + 3, 1, h - 5, c("sea:1")); a.rect(x + 28, y + 3, 1, h - 5, c("sea:1")); } },
  tank: { tall: 18, top(a, x, y, w, d) { a.shape(x, y, w, d, c("dust:4"), [5, 3, 2, 1, 1]); a.shape(x + 5, y + 3, w - 10, d - 6, c("dust:3"), [3, 2, 1]); a.disc(x + (w >> 1), y + (d >> 1), 3, c("dust:1")); }, front(a, x, y, w, h) { a.rect(x + 1, y - 4, w - 2, h + 4, c("dust:3")); a.rect(x + 1, y - 4, 6, h + 4, c("dust:4")); a.rect(x + w - 9, y - 4, 8, h + 4, c("dust:2")); a.rect(x + 1, y + 5, w - 2, 1, c("dust:2")); a.rect(x + 1, y + h - 1, w - 2, 1, c("dust:1")); } },
  mains: { tall: 16, top(a, x, y, w, d) { plain("dust:3", "dust:4")(a, x, y, w, d); for (const i of [7, 17, 27]) { a.disc(x + i, y + 5, 3, c("rust:2")); a.disc(x + i, y + 3, 2, c("rust:3")); a.rect(x + i, y - 4, 1, 6, c("dust:5")); } }, front(a, x, y, w, h) { a.rect(x, y, w, h, c("dust:2")); for (let i = 2; i < w - 2; i += 4) a.rect(x + i, y + 2, 2, h - 4, c("dust:1")); a.rect(x, y + h - 1, w, 1, c("dust:0")); } },
  vehicle: { tall: 12, top(a, x, y, w, d, t) { const [m, l] = t.look % 2 ? ["dust:4", "dust:5"] : ["rust:2", "rust:3"]; a.shape(x, y, w, d, c(m), [2, 1]); a.rect(x + 2, y, w - 4, 1, c(l)); a.rect(x + 3, y + 5, w - 6, d - 22, c(l)); a.shape(x + 3, y + d - 15, w - 6, 9, c("ink:2"), [1]); a.rect(x + 5, y + d - 13, 8, 2, c("denim:1")); a.rect(x + 1, y + d - 4, w - 2, 1, darker(c(m))); }, front(a, x, y, w, h, t) { a.rect(x, y, w, h, darker(c(t.look % 2 ? "dust:4" : "rust:2"))); a.rect(x + 3, y + 3, 5, 3, c("sand:4")); a.rect(x + w - 8, y + 3, 5, 3, c("sand:4")); a.rect(x + 10, y + 3, w - 20, 4, c("ink:2")); a.rect(x + 2, y + h - 3, 7, 3, c("ink:0")); a.rect(x + w - 9, y + h - 3, 7, 3, c("ink:0")); } },
};
/** Things that hang on a wall, or stand about in nobody's way: drawn whole, face on. */
const FLATS: Record<string, { rows(t: Thing): string[]; dx: number; dy: number; foot: number; bare?: boolean }> = {
  // the light board: who's got power, and until when
  notice: { rows: () => ["kkkkkkkkkkkkkk", "kiiiiiiiiiiiik", "kiCCCCiiCCCiik", "kiiiiiiiiiiiik", "kiccccciiccciik".slice(0, 13) + "k", "kiiiiiiiiiiiik", "kiccciiiicciik", "kiiiiiiiiiiiik", "kkkkkkkkkkkkkk"], dx: 3, dy: 1, foot: 11 },
  telly: { rows: (t) => (t.look ? ["kkkkkkkkkkkkkkkk", "kccCccccccCccccck".slice(0, 15) + "k", "kcCCCcccccCCcccck".slice(0, 15) + "k", "kccccccCCcccccck", "kCCCCCCCCCCCCCCk", "kcccccccccccccck", "kccCCccccCCCccck", "kcccccccccccccck", "kkkkkkkkkkkkkkkk"] : ["kkkkkkkkkkkkkkkk", "kiiiiiiiiiiiiiik", "kiddiiiiiiiiiiik", "kidiiiiiiiiiiiik", "kiiiiiiiiiiiiiik", "kiiiiiiiiiiiiiik", "kiiiiiiiiiiiiiik", "kiiiiiiiiiiiiiik", "kkkkkkkkkkkkkkkk"]), dx: 2, dy: 1, foot: 11 },
  // nineteen minutes to eleven
  clock: { rows: () => ["...kkkkk...", "..kpppppk..", ".kppppppPk.", "kppkpppppPk", "kpppkppppPk", "kppppkpppPk", "kpkkkpppPPk", "kppppppppPk".slice(0, 11), ".kpppppPPk.", "..kPPPPPk..", "...kkkkk..."], dx: 5, dy: 0, foot: 11 },
  steps: { rows: () => ["....tttttt....", "....TTTTTT....", "...w......w...", "...w......w...", "...tttttttt...", "...w......w...", "..w........w..", "..w........w..", "..tttttttttt..", "..w........w..", "..w........w..", ".w..........w.", ".tttttttttttt.", ".w..........w.", ".w..........w.", "w............w", "W............W"], dx: 3, dy: -1, foot: 14 },
  candles: { rows: (t) => (t.look ? ["..Y.....Y..", "..y..Y..y..", "..p..y..p..", "..p..p..p.."] : ["...........", "..k.....k..", "..p..k..p..", "..p..p..p.."]).concat(["ddddddddddd", ".....d.....", ".....d.....", ".....d.....", ".....d.....", ".....d.....", ".....d.....", ".....d.....", "...DDDDD...", "..DDDDDDD.."]), dx: 4, dy: 2, foot: 17 },
  signpost: { rows: () => ["pppppppppppppppp", "pkkpkpkkkppkkppp", "pkpkpkpkppkpkkpp", "pppppppppppppppp", "PPPPPPPPPPPPPPPP", "...d........d...", "...d........d...", "...d........d...", "...d........d...", "...d........d...", "...d........d...", "...D........D..."], dx: 2, dy: 3, foot: 15 },
  // what's left of a door, and whatever was against it
  litter: { rows: () => ["....tt......w...", ".tttttt...www...", "...TTTT..ww.....", "ww....tttttt....", ".www..TTTTTT..tt", "....ww......ttt.", "tttt....www..T..", "TTT....ww......."], dx: 2, dy: 8, foot: 0 },
};
const CHAIR = ["..wwwwww..", "..wWWWWw..", "..w....w..", ".wwwwwwww.", ".WWWWWWWW.", ".d......d.", ".d......d."];

/** Something standing in a room. */
export function paintThing(t: Thing): Sprite {
  const flat = FLATS[t.what];
  if (flat) {
    const rows = flat.rows(t), a = new Art(Math.max(...rows.map((r) => r.length)) + 2, rows.length + 2);
    a.rows(rows, 1, 1, { k: c("ink:1"), i: c("ink:2"), c: c(t.what === "telly" ? "cyan:1" : "cyan:2"), C: c("cyan:3"), d: c("dust:2"), D: c("dust:1"), p: c("dust:5"), P: c("dust:4"), t: c("wood:3"), T: c("wood:1"), w: c("wood:2"), W: c("wood:0"), y: c("gold:3"), Y: c("gold:4") });
    return { art: edged(a), x: EDGE + t.x * T + flat.dx - 1, y: TOP + t.y * T + flat.dy - 1, foot: flat.foot ? TOP + t.y * T + flat.foot : 0 };
  }
  if (t.what === "chair") {
    const a = new Art(12, 9), rows = CHAIR;
    a.rows(rows, 1, 1, { w: c("wood:3"), W: c("wood:2"), d: c("wood:0") });
    return { art: edged(a), x: EDGE + t.x * T + 3, y: TOP + t.y * T + 6, foot: TOP + t.y * T + 9 };
  }
  if (t.what === "stairs") {
    const a = new Art(T, t.h * T);
    for (let j = 0; j < t.h * T; j += 5) {
      a.rect(2, j, T - 4, 3, c("dust:3"));
      a.rect(2, j + 3, T - 4, 2, c("dust:0"));
    }
    return { art: a, x: EDGE + t.x * T, y: TOP + t.y * T, foot: 0 };
  }
  const m = MAKE[t.what] ?? MAKE.crate, w = t.w * T - 4, d = t.h * T - 9, spare = 8, a = new Art(w + 4, d + m.tall + spare + 3), y = spare;
  m.front(a, 2, y + d, w, m.tall, t);
  m.top(a, 2, y, w, d, t);
  // its foot is the bottom of its last tile, a little in from the edge
  return { art: edged(a), x: EDGE + t.x * T, y: TOP + t.y * T + t.h * T - 3 - m.tall - d - spare, foot: TOP + (t.y + t.h) * T - 3 };
}
/** The same thing with a gold line round it: it's there to be used. */
export function gilded(s: Sprite): Sprite {
  const { w, h, px } = s.art, out = blank(w + 2, h + 2), at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : 0);
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) out.px[(y + 1) * out.w + x + 1] = at(x, y) || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? c("gold:3") : 0);
  return { ...s, art: out, x: s.x - 1, y: s.y - 1 };
}
/** A dark line round whatever's been drawn. */
function edged(a: Art): Pixels {
  const out = blank(a.w, a.h);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = y * a.w + x, near = (dx: number, dy: number) => x + dx >= 0 && y + dy >= 0 && x + dx < a.w && y + dy < a.h && a.px[(y + dy) * a.w + x + dx];
    out.px[i] = a.px[i] || (near(-1, 0) || near(1, 0) || near(0, -1) || near(0, 1) ? c("ink:1") : 0);
  }
  return out;
}

// ------------------------------------------------------------------------------------------ and what's worth having
/** What each of them looks like, one lot of it: the more there is the more of them stand there. */
const GOOD: Record<string, { rows: string[]; keys: Record<string, string> }> = {
  food: { rows: ["rrrr", "ssss", "ssss", "rrrr", "RRRR"], keys: { r: "rust:4", s: "sand:4", R: "rust:2" } },
  water: { rows: [".w.", "ddd", "dDd", "dDd", "dDd", "ddd"], keys: { w: "dust:5", d: "denim:3", D: "denim:2" } },
  medicine: { rows: ["wwwww", "wwgww", "wgggw", "wwgww", "WWWWW"], keys: { w: "dust:5", g: "sea:3", W: "dust:3" } },
  timber: { rows: ["wwwwwwww", "WWWWWWWW", "wwwwwwww", "WWWWWWWW"], keys: { w: "wood:4", W: "wood:2" } },
  parts: { rows: [".ddd.", "ddkdd", "dkkkd", "ddkdd", ".DDD."], keys: { d: "dust:4", k: "ink:2", D: "dust:2" } },
  charge: { rows: [".k.k.", "ddddd", "dcccd", "ddddd", "DDDDD"], keys: { k: "dust:5", d: "dust:2", c: "cyan:2", D: "ink:3" } },
  rounds: { rows: ["g.g.g", "g.g.g", "G.G.G", "G.G.G"], keys: { g: "gold:4", G: "gold:2" } },
  filters: { rows: [".sss.", "sdsds", "ssdss", "sdsds", ".SSS."], keys: { s: "sand:4", d: "dust:2", S: "sand:2" } },
  plm: { rows: [".w.w.", "ss.ss", "ss.ss", "SS.SS"], keys: { w: "dust:5", s: "sea:5", S: "sea:4" } },
  papers: { rows: ["wwwww", "wddww", "wwwww", "wdddw", "WWWWW"], keys: { w: "dust:5", d: "dust:2", W: "dust:3" } },
  key: { rows: [".ggg....", ".g.gggg.", ".ggg.g.g"], keys: { g: "gold:4" } },
  implant: { rows: ["kkkkkkk", "kcCCCck", "kkkkkkk", "ddddddd"], keys: { k: "dust:1", c: "cyan:2", C: "cyan:3", d: "ink:3" } },
  paper: { rows: [".gg....", "wwwwww", "wddddw", "wwwwww", "wdddww", "WWWWWW"], keys: { g: "gold:3", w: "dust:5", d: "dust:1", W: "dust:3" } },
};
/** A lot of something, in or on what it's kept in, or just lying there. */
export function paintPile(p: Pile, t: Thing | null, w: number, heavy: number): Sprite {
  const g = GOOD[p.of], gw = Math.max(...g.rows.map((r) => r.length)), n = p.key || p.implant || p.paper ? 1 : Math.max(1, Math.min(3, Math.ceil((p.much * heavy) / 2.4))), wide = Math.min(16, n * (gw + 1) - 1), a = new Art(wide + 2, g.rows.length + 2), [x, y] = corner(w, p.at), keys = Object.fromEntries(Object.entries(g.keys).map(([k, v]) => [k, c(v)]));
  for (let k = 0; k < n; k++) a.rows(g.rows, 1 + k * (gw + 1), 1, keys);
  const m = t && MAKE[t.what], h = a.h, foot = t ? TOP + (t.y + t.h) * T - 3 : y + 15;
  // on top of something low, in the front of something tall, or on the floor
  const last = !!t && Math.floor(p.at / w) === t.y + t.h - 1, at = !m ? y + 14 - h : m.tall >= 12 ? (last ? y + T - 5 - h : y + T - 6 - h - 2) : y + T - 9 - m.tall - (h >> 1) + 3;
  return { art: edged(a), x: x + ((T - a.w) >> 1), y: at, foot: foot + 0.5 };
}
