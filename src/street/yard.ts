// What your camp looks like on the map (agreed pictures: art/ui/home_at_dawn.png up close, three_groups_out.png from
// above): a wall of salvaged board round the old church, the yard inside it swept and put to use, and your camp's blue
// over everything within. Laid over the map's own tiles, by whole-map positions only, so tiles still meet.
// Pure: a tile's pixels in, the same pixels changed.
import { blank, type Pixels } from "../art/pixels";
import type { GameMap } from "../map/mapData";
import { col, darker, everyColour } from "../map/palette";
import { fillRings } from "../map/raster";
import { drawGround, type Level } from "../map/render";
import { HOME, LINES, WALL } from "./home";
import { eachPixel, type P } from "./thread";

// ---- your camp's colour: light and dark stay as they are, everything leans to blue
const [DARK, MID, LIGHT] = [[0.03, 0.09, 0.22], [0.1, 0.34, 0.62], [0.62, 0.8, 0.95]], SPLIT = 0.55, STRENGTH = 0.4;
const blues = new Map<number, number>();
export function blue(px: number): number {
  let out = blues.get(px);
  if (out === undefined) {
    const c = [(px & 255) / 255, ((px >>> 8) & 255) / 255, ((px >>> 16) & 255) / 255], L = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    const [r, g, b] = c.map((v, k) => {
      const to = L < SPLIT ? DARK[k] + (MID[k] - DARK[k]) * (L / SPLIT) : MID[k] + (LIGHT[k] - MID[k]) * ((L - SPLIT) / (1 - SPLIT));
      return Math.round((v * (1 - STRENGTH) + to * STRENGTH) * 255);
    });
    blues.set(px, (out = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0));
  }
  return out;
}
/** One palette step darker, for shadows that fall in the yard as well as anywhere else. */
const plain = new Map(everyColour().map((c) => [blue(c), c]));
export const inShade = (px: number): number => (plain.has(px) ? blue(darker(plain.get(px)!)) : darker(px));
export const inBlue = (p: Pixels): Pixels => ({ ...p, px: p.px.map((c) => (c >>> 24 ? blue(c) : c)) });

// ---- the wall, and what's in the yard, worked out once for each size it's drawn at
interface Laid {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** what's drawn, 0 where there's nothing */
  ink: Uint32Array;
  /** how many steps darker the ground is */
  shade: Uint8Array;
  /** 1 = inside the wall's line */
  within: Uint8Array;
  /** 1 = so near the wall that the path it was built along has gone; 2 = by the gate, where the old road ran in */
  near: Uint8Array;
  /** 1 = the wall itself, which keeps its own colours */
  wall: Uint8Array;
}
const ringOf = (k: number) => HOME.ring.map(([x, y]) => [x * k, y * k] as P);

/** A wall along a line (in pixels): so many rows of lit top, then so many of face, hanging down the map from it. `wide` =
 *  how thick it is where it runs straight up the map. */
function band(line: readonly P[], top: number, face: number, wide: number, each: (x: number, y: number, part: "top" | "face", along: number) => void) {
  const done = new Map<string, "top" | "face">();
  eachPixel(line, (x, y, d) => {
    for (let i = 0; i < wide; i++) {
      const X = Math.round(x) + i - (wide >> 1), Y = Math.round(y);
      for (let k = 0; k < top + face; k++) {
        const key = `${X},${Y + k}`, part = k < top ? "top" : "face", had = done.get(key);
        if (had === "top" || had === part) continue;
        done.set(key, part);
        each(X, Y + k, part, d);
      }
    }
  });
}

const laid = new Map<number, Laid>();
function layOut(A: number): Laid {
  const had = laid.get(A);
  if (had) return had;
  const xs = HOME.ring.map((p) => p[0]), ys = HOME.ring.map((p) => p[1]), x0 = Math.floor((Math.min(...xs) - 14) * A), y0 = Math.floor((Math.min(...ys) - 14) * A);
  const w = Math.ceil((Math.max(...xs) + 14) * A) - x0, h = Math.ceil((Math.max(...ys) + 24) * A) - y0, n = w * h;
  const out: Laid = { x0, y0, w, h, ink: new Uint32Array(n), shade: new Uint8Array(n), within: new Uint8Array(n), near: new Uint8Array(n), wall: new Uint8Array(n) };
  laid.set(A, out);
  const { ink, shade, within, near, wall } = out;
  const at = (x: number, y: number) => (x >= x0 && y >= y0 && x < x0 + w && y < y0 + h ? (y - y0) * w + x - x0 : -1);
  const put = (x: number, y: number, c: number) => {
    const i = at(x, y);
    if (i >= 0) ink[i] = c;
  };
  const dim = (x: number, y: number) => {
    const i = at(x, y);
    if (i >= 0) ink[i] ? (ink[i] = darker(ink[i])) : shade[i]++;
  };
  fillRings([new Float64Array(HOME.ring.flat())], A, x0, y0, w, h, (row, a, b) => within.fill(1, row * w + a, row * w + b));
  const ring = ringOf(A), closed = [...ring, ring[0]], reach = Math.round((A < 1 ? 9 : 5) * A);
  eachPixel(closed, (x, y) => {
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (i * i + j * j <= reach * reach) { const t = at(Math.round(x) + i, Math.round(y) + j); if (t >= 0) near[t] = 1; }
  });
  for (let j = 0, r = 16 * A; j < h; j++) for (let i = 0; i < w; i++) if (!near[j * w + i] && Math.hypot(x0 + i - HOME.gate[0] * A, y0 + j - HOME.gate[1] * A) < r) near[j * w + i] = 2;
  if (A >= 1) furnish(A, put, dim);

  if (A < 1) {
    // from far above: one line, dark along its lower edge, and a gate you can pick out
    const t = Math.max(1, Math.round(A * 4)), set = (x: number, y: number, c: number) => {
      put(x, y, c);
      const i = at(x, y);
      if (i >= 0) wall[i] = 1;
    };
    eachPixel(closed, (x, y) => { for (let k = 1; k <= t; k++) set(Math.round(x), Math.round(y) + t - 1 + k, col("ink:2")); });
    eachPixel(closed, (x, y) => {
      const gate = Math.hypot(x - HOME.gate[0] * A, y - HOME.gate[1] * A) < WALL.gate * A + 0.6;
      for (let k = 0; k < t; k++) set(Math.round(x), Math.round(y) + k, col(gate ? "rust:3" : "wood:4"));
    });
    return out;
  }
  const line = LINES.wall.map(([x, y]) => [x * A, y * A] as P), mine = new Map<number, number>();
  const total = line.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
  const TOP = WALL.top * A, FACE = WALL.face * A, wide = A > 1 ? 3 : 1;
  band(line, TOP, FACE, wide, (x, y, part, d) => {
    const i = at(x, y), u = d / A;
    if (i < 0) return;
    const joint = part === "face" && u % 9 < 1 / A, cloth = u % 36 >= 18 && u % 36 < 20 && u > 4 && u < total / A - 4;
    mine.set(i, part === "top" ? col(cloth ? "gold:4" : "wood:4") : col(cloth ? "gold:3" : joint ? "wood:1" : "wood:2"));
  });
  // a post at each side of the gateway
  for (const [X, Y] of [line[0], line[line.length - 1]].map((p) => p.map(Math.round))) {
    const r = A > 1 ? 2 : 1;
    for (let j = -r; j < TOP + FACE + r; j++) for (let i = -r; i <= r; i++) { const t = at(X + i, Y + j); if (t >= 0) mine.set(t, col(j < TOP ? "wood:3" : "wood:0")); }
  }
  // its shadow, then a dark line round it, then the wall
  const cast = new Set<number>();
  for (const i of mine.keys()) for (let k = 1; k <= 3 * A; k++) { const t = i + Math.min(k, 2 * A) + k * w; if (t < n && !mine.has(t)) cast.add(t); }
  for (const t of cast) ink[t] ? (ink[t] = darker(ink[t])) : shade[t]++;
  for (const i of mine.keys()) for (const t of [i - 1, i + 1, i - w, i + w]) if (t >= 0 && t < n && !mine.has(t)) { ink[t] = col("ink:2"); wall[t] = 1; }
  for (const [i, c] of mine) { ink[i] = c; wall[i] = 1; }
  return out;
}

/** the fire, from high up and close to; and a row of greens, close to: two plants, over and over */
const FIRE_SMALL = ["..a.b.a..", ".bsssssb.", "assssgssa", ".bsgGgsb.", "asrgGgrsa", ".bsrgrsb.", "..a.b.a.."];
const FIRE = [
  ".....bb..bb......", "..bbbaa..aabbb...", "..baa.ssss.aab...", "bb..ssdddss..bbb.", "aa.ssdgGgdss.aab.", "..ssddgGGgdds..a.", "bbssdrgGGgrdssbb.",
  "aasdwrggGgrwdsaa.", "..sdWwrggrwWds...", "bb.ssdwrrwdss.bb.", "aab..sWddWs..baa.", "..abbb.ss.bbba...", "....aa.bb.aa.....",
];
const BED = [".oO..Oo.", "oOOooOOo", "oOoooOoo", ".oo..oo.", "........", "........"];

/** What's in the yard, few and big: shade cloth, food beds, water tanks, a stack of wood and the fire. Places and sizes
 *  are in map units; `A` = pixels to a unit. */
function furnish(A: number, put: (x: number, y: number, c: number) => void, dim: (x: number, y: number) => void) {
  const box = (x: number, y: number, w: number, h: number, each: (x: number, y: number, i: number, j: number) => void) => {
    const X = Math.round(x * A), Y = Math.round(y * A), W = Math.round(w * A), H = Math.round(h * A);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) each(X + i, Y + j, i, j);
  };
  const edge = (x: number, y: number, w: number, h: number) => {
    const X = Math.round(x * A) - 1, Y = Math.round(y * A) - 1, W = Math.round(w * A) + 2, H = Math.round(h * A) + 2;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (i === 0 || j === 0 || i === W - 1 || j === H - 1) put(X + i, Y + j, col("ink:2"));
  };
  /** a solid thing: its top, its front face, and its shadow */
  const solid = (x: number, y: number, w: number, h: number, tall: number, top: (i: number, j: number) => number, front: (i: number, j: number) => number) => {
    box(x + 2, y + 2, w, h + tall, dim);
    edge(x, y, w, h + tall);
    box(x, y, w, h, (X, Y, i, j) => put(X, Y, top(i, j)));
    box(x, y + h, w, tall, (X, Y, i, j) => put(X, Y, front(i, j)));
  };
  // food beds
  for (let r = 0; r < 3; r++)
    box(2062, 9122 + r * 5, 34, 3, (X, Y, i, j) => put(X, Y, A === 1 ? (j === 0 ? col("olive:2") : j === 1 && i % 2 === 0 ? col("olive:3") : col("wood:1")) : BED[j][i % 8] === "." ? col("wood:1") : col(BED[j][i % 8] === "o" ? "olive:2" : "olive:3")));
  // shade cloth on four poles, striped in your gold, its shadow lying clear of it
  box(2040, 9147, 30, 15, dim);
  for (const x of [2036, 2065]) box(x, 9155, 1, 6, (X, Y) => put(X, Y, col("wood:0")));
  edge(2036, 9140, 30, 15);
  box(2036, 9140, 30, 15, (X, Y, i, j) => {
    const c = col((i / A) % 6 < 3 ? "gold:3" : "sand:4");
    put(X, Y, j >= 13 * A ? darker(c) : c);
  });
  // the fire, in its ring of stones
  const rows = A > 1 ? FIRE : FIRE_SMALL, keys: Record<string, number> = { a: col("dust:2"), b: col("dust:3"), s: col("dust:1"), d: col("dust:0"), w: col("wood:2"), W: col("wood:1"), g: col("gold:3"), G: col("gold:4"), r: col("rust:3") };
  const fx = Math.round(HOME.fire[0] * A) - (rows[0].length >> 1), fy = Math.round(HOME.fire[1] * A) - (rows.length >> 1);
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && put(fx + i, fy + j, keys[ch])));
  // a stack of split wood
  solid(2160, 9160, 12, 5, 3, (_i, j) => col(A > 1 && j % 4 === 3 ? "wood:2" : "wood:3"), (i, j) => col(A > 1 && (i + (j >> 1) * 2) % 4 < 2 && j % 2 === 0 ? "wood:3" : "wood:1"));
  // water tanks
  for (let k = 0; k < 3; k++) solid(2136 + 9 * k, 9196 - 3 * k, 7, 6, 4, (i, j) => col(A > 1 && (j === 0 || i === 0) ? "denim:3" : A > 1 && j < 9 && j > 2 && i > 3 && i < 10 ? "denim:2" : "denim:3"), () => col("denim:1"));
}

/** The gate, shut across the gateway or swung back into the yard: a picture, and where its corner goes (in whole-map pixels). */
export function gatePixels(A: number, open: boolean): { art: Pixels; x: number; y: number } {
  const g = LINES.gate.map(([x, y]) => [x * A, y * A] as P), a = g[0], b = g[g.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, s = Math.sign(-uy * (HOME.middle[0] * A - a[0]) + ux * (HOME.middle[1] * A - a[1])), half = len / 2;
  // each half swings in on its own post
  const swung = (p: P, k: number): P[] => [p, [p[0] + (-uy * s * 0.94 + ux * k * 0.34) * half, p[1] + (ux * s * 0.94 + uy * k * 0.34) * half]];
  const lines = open ? [swung(a, 1), swung(b, -1)] : [g], put = new Map<string, [number, number, number]>();
  for (const line of lines) band(line, WALL.top * A, WALL.face * A, A > 1 ? 3 : 1, (x, y, part, d) => put.set(`${x},${y}`, [x, y, col(part === "top" ? "rust:3" : (d / A) % 4.5 < 1 / A ? "rust:0" : "rust:1")]));
  const xs = [...put.values()].map((p) => p[0]), ys = [...put.values()].map((p) => p[1]), x = Math.min(...xs) - 1, y = Math.min(...ys) - 1, art = blank(Math.max(...xs) - x + 2, Math.max(...ys) - y + 2);
  for (const [X, Y] of put.values()) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!put.has(`${X + i},${Y + j}`)) art.px[(Y + j - y) * art.w + X + i - x] = col("ink:2");
  for (const [X, Y, c] of put.values()) art.px[(Y - y) * art.w + X - x] = c;
  return { art, x, y };
}

const PALE = new Set([col("sand:4"), col("dust:5")]), [SAND1, SAND2, SAND3] = [1, 2, 3].map((i) => col(`sand:${i}`));

/** Lay your camp over a tile. */
export function layHome(px: Uint32Array, map: GameMap, lv: Level, tx: number, ty: number, size: number) {
  const A = lv.n === 1 ? 2 : lv.apu, f = lv.apu / A, ox = tx * size, oy = ty * size, { x0, y0, w, h, ink, shade, within, near, wall } = layOut(A);
  if ((x0 + w) * f <= ox || x0 * f >= ox + size || (y0 + h) * f <= oy || y0 * f >= oy + size) return;
  const bare = drawGround(map, lv, ox, oy, size, size, true), built = new Uint8Array(size * size);
  for (const p of map.pieces) {
    if (p.x1 * lv.apu < ox || p.x0 * lv.apu > ox + size || (p.y1 + 6) * lv.apu < oy || p.y0 * lv.apu > oy + size) continue;
    const tall = Math.max(1, Math.round(Math.min(p.lift, 5) * lv.apu));
    fillRings(p.rings, lv.apu, ox, oy - tall, size, size + tall, (row, a, b) => {
      for (let d = 0; d <= tall; d++) if (row - tall + d >= 0 && row - tall + d < size) built.fill(1, (row - tall + d) * size + a, (row - tall + d) * size + b);
    });
  }
  for (let y = 0; y < size; y++) {
    const j = Math.floor((oy + y) / f) - y0;
    if (j < 0 || j >= h) continue;
    for (let x = 0; x < size; x++) {
      const i = Math.floor((ox + x) / f) - x0;
      if (i < 0 || i >= w) continue;
      const q = j * w + i, t = y * size + x, yard = within[q] === 1;
      let c = px[t];
      if (!built[t]) {
        // the path the wall was built along has gone; inside, the ground is swept to one calm tone
        if (yard ? near[q] === 1 || (near[q] === 2 && !PALE.has(c)) : near[q] === 1 && PALE.has(c)) c = yard ? SAND3 : bare[t];
        if (yard) c = c === SAND2 ? SAND3 : c === SAND1 ? SAND2 : c;
      }
      for (let k = 0; k < shade[q]; k++) c = darker(c);
      if (ink[q]) c = ink[q];
      px[t] = yard && !wall[q] ? blue(c) : c;
    }
  }
}

