// Any camp laid over the map's own tiles (agreed: art/ui/home_at_dawn.png close to, three_groups_out.png from above,
// another_camp.png): the wall, what it's made of and how it's holding, the yard put to use, and the camp's colour over
// everything within. By whole-map positions only, so tiles still meet. Pure: a tile's pixels in, the same ones changed.
import { blank, type Pixels } from "../art/pixels";
import type { GameMap, Piece } from "../map/mapData";
import { col, darker } from "../map/palette";
import { fillRings } from "../map/raster";
import { DRESS, type Wears } from "../map/dress";
import { dressGround, drawGround, type Level } from "../map/render";
import { eachPixel } from "../street/thread";
import { postAt } from "../world/land";
import type { P, Post } from "../world/types";
import { parts } from "../walk/cut";
import type { CampLook, Stuff } from "./look";
import { drawFire, drawThing, solid, type Brush } from "./things";
import { tinted } from "./tint";

/** How the wall is built: rows of lit top and of face hanging down the map from its line, and half the gateway. */
export const WALL = { top: 3, face: 4, gate: 9 };

export const linesOf = (c: { ring: readonly P[]; gate: P }) => parts(c.ring, c.gate, WALL.gate) as unknown as { wall: P[]; gate: P[] };

// ---- what the wall's made of: the colours of a point `u` units along it, on its top or `row` (0 to 1) down its face
type Look = (u: number, part: "top" | "face", row: number, A: number) => string;
const joints = (u: number, every: number, A: number) => u % every < 1 / A;
const YOURS: Look[] = [
  (u, part, _row, A) => (part === "top" ? "wood:4" : joints(u, 9, A) ? "wood:1" : "wood:2"),
  (u, part, row, A) => (part === "top" ? (joints(u, 5, A) ? "wood:3" : "sand:2") : row > 0.3 && row < 0.56 ? "wood:4" : joints(u, 5, A) ? "wood:1" : "wood:3"),
  (u, part, _row, A) => {
    const ramp = ["rust", "denim", "olive", "brick"][Math.floor(u / 26) % 4], end = u % 26 < 1.5;
    return end ? "ink:2" : part === "top" ? `${ramp}:3` : A > 1 && Math.floor(u * A) % 4 < 2 ? `${ramp}:1` : `${ramp}:2`;
  },
  (u, part, row, A) => (part === "top" ? (joints(u, 14, A) ? "dust:2" : "dust:4") : joints(u, 14, A) ? "dust:0" : A > 1 && u % 7 < 1 / A && (row < 0.2 || row > 0.7) ? "ink:3" : "dust:2"),
];
const THEIRS: Record<Exclude<Stuff, "yours">, Look> = {
  stone: (u, part, row, A) => (part === "top" ? "dust:5" : joints(u + (row > 0.5 ? 5 : 0), 10, A) ? "sand:0" : "sand:2"),
  boats: (u, part, row, A) => (part === "top" ? (u % 30 < 2 ? "wood:1" : "dust:5") : u % 30 < 2 ? "wood:0" : row < 0.35 ? "wood:4" : joints(u, 6, A) ? "wood:1" : "wood:3"),
  boxes: YOURS[2],
  brick: (u, part, row, A) => (part === "top" ? "brick:4" : joints(u + (row > 0.5 ? 3 : 0), 6, A) ? "brick:1" : "brick:3"),
  plate: (u, part, row, A) => (part === "top" ? "dust:5" : joints(u, 20, A) ? "dust:1" : row < 0.3 && u % 20 > 9 && u % 20 < 11 ? "cyan:2" : "dust:3"),
};

// ---- laid out once for each camp and size, and kept
interface Laid {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** what's drawn on the ground, 0 where there's nothing; and on their roofs */
  ink: Uint32Array;
  over: Uint32Array;
  /** how many steps darker the ground is */
  shade: Uint8Array;
  within: Uint8Array;
  /** 1 = so near the wall that the path it was built along has gone; 2 = by the gate, where the old road ran in */
  near: Uint8Array;
  /** 1 = the wall itself, which keeps its own colours */
  wall: Uint8Array;
}
const laid = new Map<string, Laid>();
const KEPT = 24;

const lengths = (line: readonly P[]) => line.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
const at = (line: readonly P[], d: number): P => {
  for (let i = 0; i + 1 < line.length; i++) {
    const long = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    if (d <= long || i + 2 === line.length) return [line[i][0] + ((line[i + 1][0] - line[i][0]) * d) / (long || 1), line[i][1] + ((line[i + 1][1] - line[i][1]) * d) / (long || 1)];
    d -= long;
  }
  return line[0];
};

/** How far along the wall the middle of a stretch is: the longest run of it. */
function middleOf(post: readonly Post[], which: Post): number {
  let best = 0, mid = 0, from = -1;
  for (let u = 0; u <= post.length; u++) {
    if (post[u] === which) from = from < 0 ? u : from;
    else if (from >= 0) {
      if (u - from > best) [best, mid] = [u - from, (from + u - 1) / 2];
      from = -1;
    }
  }
  return mid;
}

/** Which stretch each unit along the wall belongs to, and where it's given way. */
function stretchesOf(c: CampLook, line: readonly P[], long: number) {
  const post: Post[] = [], runs: { post: Post; from: number; to: number }[] = [];
  for (let u = 0; u <= Math.ceil(long); u++) {
    const p = postAt(c, ...at(line, Math.min(u, long)));
    post.push(p);
    const last = runs[runs.length - 1];
    if (last?.post === p) last.to = u;
    else runs.push({ post: p, from: u, to: u });
  }
  const gaps: { from: number; to: number }[] = [];
  for (const p of new Set(post)) {
    if (c.posts[p].bad < 3 && !c.gone) continue;
    const r = runs.filter((x) => x.post === p).sort((a, b) => b.to - b.from - (a.to - a.from))[0], mid = (r.from + r.to) / 2, half = Math.min(8, (r.to - r.from) / 2);
    gaps.push({ from: mid - half, to: mid + half });
  }
  return { post, gaps };
}

function layOut(c: CampLook, sign: string, A: number): Laid {
  const key = `${A}|${sign}`, had = laid.get(key);
  if (had) return had;
  const all = c.stakes ? [...c.ring, ...c.stakes] : c.ring, xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.floor((Math.min(...xs) - 16) * A), y0 = Math.floor((Math.min(...ys) - 20) * A), w = Math.ceil((Math.max(...xs) + 16) * A) - x0, h = Math.ceil((Math.max(...ys) + 26) * A) - y0, n = w * h;
  const out: Laid = { x0, y0, w, h, ink: new Uint32Array(n), over: new Uint32Array(n), shade: new Uint8Array(n), within: new Uint8Array(n), near: new Uint8Array(n), wall: new Uint8Array(n) };
  laid.set(key, out);
  if (laid.size > KEPT) laid.delete(laid.keys().next().value!);
  const { ink, over, shade, within, near, wall } = out;
  const cell = (x: number, y: number) => (x >= x0 && y >= y0 && x < x0 + w && y < y0 + h ? (y - y0) * w + x - x0 : -1);
  const brush: Brush = {
    A,
    put: (x, y, k) => { const i = cell(x, y); if (i >= 0) ink[i] = k; },
    dim: (x, y) => { const i = cell(x, y); if (i >= 0) ink[i] ? (ink[i] = darker(ink[i])) : shade[i]++; },
  };
  const roof: Brush = { A, put: (x, y, k) => { const i = cell(x, y); if (i >= 0) over[i] = k; }, dim: () => {} };

  fillRings([new Float64Array(c.ring.flat())], A, x0, y0, w, h, (row, a, b) => within.fill(1, row * w + a, row * w + b));
  const closed = [...c.ring, c.ring[0]].map(([x, y]) => [x * A, y * A] as P), reach = Math.round((A < 1 ? 9 : 5) * A);
  eachPixel(closed, (x, y) => {
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (i * i + j * j <= reach * reach) { const t = cell(Math.round(x) + i, Math.round(y) + j); if (t >= 0) near[t] = 1; }
  });
  for (let j = 0, r = 16 * A; j < h; j++) for (let i = 0; i < w; i++) if (!near[j * w + i] && Math.hypot(x0 + i - c.gate[0] * A, y0 + j - c.gate[1] * A) < r) near[j * w + i] = 2;

  const lines = linesOf(c), line = lines.wall.map(([x, y]) => [x * A, y * A] as P), long = lengths(lines.wall), { post, gaps } = stretchesOf(c, lines.wall, long);
  const look = (u: number): Look => (c.stuff === "yours" ? YOURS[c.posts[post[Math.min(post.length - 1, Math.max(0, Math.floor(u)))]].tier] : THEIRS[c.stuff]);
  const gap = (u: number) => gaps.some((g) => u > g.from && u < g.to);

  if (A < 1) {
    // from far above: one line, dark along its lower edge, and a gate you can pick out
    const t = Math.max(1, Math.round(A * 4)), set = (x: number, y: number, k: number) => {
      const i = cell(x, y);
      if (i < 0) return;
      ink[i] = k;
      wall[i] = 1;
    };
    eachPixel(line, (x, y, d) => { if (!gap(d / A)) for (let k = 1; k <= t; k++) set(Math.round(x), Math.round(y) + t - 1 + k, col("ink:2")); });
    eachPixel(line, (x, y, d) => { if (!gap(d / A)) for (let k = 0; k < t; k++) set(Math.round(x), Math.round(y) + k, col(look(d / A)(3, "top", 0, 1))); });
    if (!c.gone) eachPixel(lines.gate.map(([x, y]) => [x * A, y * A] as P), (x, y) => { for (let k = 0; k < t; k++) set(Math.round(x), Math.round(y) + k, col("rust:3")); });
    for (const g of gaps) for (const u of [g.from, g.to]) { const [x, y] = at(lines.wall, u); if (!c.gone) set(Math.round(x * A), Math.round(y * A), col("red:3")); }
    if (c.stakes) stakes(brush, c.stakes);
    for (const p of c.flags) {
      const [x, y] = at(lines.wall, middleOf(post, p)), X = Math.round(x * A), Y = Math.round(y * A);
      for (let k = -4; k <= 0; k++) set(X, Y + k, col("ink:2"));
      for (const [i, j] of [[1, -4], [2, -4], [3, -4], [1, -3], [2, -3]]) set(X + i, Y + j, col(j < -3 ? "red:3" : "red:2"));
    }
    return out;
  }

  if (!c.gone) {
    for (const t of c.things) drawThing(brush, t, c.id === "home");
    drawFire(brush, ...c.fire);
  }

  // ---- the wall
  const TOP = WALL.top * A, FACE = WALL.face * A, wide = A > 1 ? 3 : 1, part = new Uint8Array(n), far = new Float32Array(n), down = new Uint8Array(n);
  eachPixel(line, (x, y, d) => {
    const u = d / A;
    if (gap(u)) return;
    const worn = c.posts[post[Math.min(post.length - 1, Math.floor(u))]].bad, off = c.gone ? 5 : worn === 2 ? 3 : worn === 1 ? 1 : 0;
    // worn walls lose the tops of their boards, a few together, and badly worn ones lose whole boards
    const board = Math.floor(u / 4.5), lost = off && ((board * 7919) % 17) < off * 2 ? Math.min(TOP + FACE - 2, off * A) : 0;
    for (let i = 0; i < wide; i++) {
      const X = Math.round(x) + i - (wide >> 1), Y = Math.round(y);
      for (let k = lost; k < TOP + FACE; k++) {
        const q = cell(X, Y + k), p = k < TOP + (lost ? lost : 0) && k - lost < TOP ? 2 : 1;
        if (q < 0 || part[q] >= p) continue;
        part[q] = p;
        far[q] = u;
        down[q] = Math.max(0, Math.round(((k - TOP) / FACE) * 100));
      }
    }
  });
  const mine = new Uint32Array(n), theirs: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!part[i]) continue;
    const u = far[i], top = part[i] === 2, mended = c.posts[post[Math.min(post.length - 1, Math.floor(u))]], patch = mended.patched && (Math.floor(u / 9) * 7) % 5 < 2;
    const cloth = c.stuff === "yours" && u % 36 >= 18 && u % 36 < 20 && u > 4 && u < long - 4;
    let k = col(cloth ? (top ? "gold:4" : "gold:3") : patch ? (top ? "dust:3" : joints(u, 3, A) ? "rust:1" : "rust:2") : look(u)(u, top ? "top" : "face", down[i] / 100, A));
    if (mended.bad === 2 && !cloth) k = darker(k);
    mine[i] = k;
    theirs.push(i);
  }
  const block = (X: number, Y: number, r: number, tall: number, a: string, b: string) => {
    for (let j = -r; j < tall; j++) for (let i = -r; i <= r; i++) { const t = cell(X + i, Y + j); if (t >= 0) { if (!mine[t]) theirs.push(t); mine[t] = col(j < TOP - r ? a : b); } }
  };
  // a post at each side of the gateway
  const postInk = c.stuff === "yours" ? ["wood:3", "wood:0"] : ["dust:5", "sand:1"];
  if (!c.gone) for (const [X, Y] of [line[0], line[line.length - 1]].map((p) => p.map(Math.round))) block(X, Y, A > 1 ? 2 : 1, TOP + FACE + (A > 1 ? 2 : 1), postInk[0], postInk[1]);
  // its shadow, then a dark line round it, then the wall
  const cast = new Uint8Array(n);
  for (const i of theirs) for (let k = 1; k <= 3 * A; k++) { const t = i + Math.min(k, 2 * A) + k * w; if (t < n && !mine[t]) cast[t] = 1; }
  for (let t = 0; t < n; t++) if (cast[t]) ink[t] ? (ink[t] = darker(ink[t])) : shade[t]++;
  for (const i of theirs) for (const t of [i - 1, i + 1, i - w, i + w]) if (t >= 0 && t < n && !mine[t]) { ink[t] = col("ink:2"); wall[t] = 1; }
  for (const i of theirs) { ink[i] = mine[i]; wall[i] = 1; }
  // where it's given way: splinters on the ground, and a red edge either side
  for (const g of gaps) {
    for (let k = 0; k < 9; k++) {
      const [x, y] = at(lines.wall, g.from + ((g.to - g.from) * (k + 0.5)) / 9), s = (k * 37) % 7;
      for (let i = 0; i < (2 + (s % 3)) * A; i++) { brush.put(Math.round((x + s - 3) * A) + i, Math.round((y + ((k * 53) % 11) - 2) * A), col(k % 3 ? "wood:2" : "wood:4")); brush.put(Math.round((x + s - 3) * A) + i, Math.round((y + ((k * 53) % 11) - 2) * A) + 1, col("wood:0")); }
    }
    if (!c.gone) for (const u of [g.from, g.to]) { const [x, y] = at(lines.wall, u); for (let j = 0; j < TOP + FACE; j++) for (let i = 0; i < A; i++) { const t = cell(Math.round(x * A) + i, Math.round(y * A) + j); if (t >= 0) { ink[t] = col(j < TOP ? "red:3" : "red:2"); wall[t] = 1; } } }
  }
  // ---- on the wall and outside it
  const wallBrush: Brush = { A, put: (x, y, k) => { const i = cell(x, y); if (i >= 0) { ink[i] = k; wall[i] = 1; } }, dim: brush.dim };
  for (const [x, y] of c.towers) {
    for (const i of [0, 9]) for (let j = 0; j < 9 * A; j++) for (let k = 0; k < A; k++) wallBrush.put(Math.round((x - 5 + i) * A) + k, Math.round((y - 2) * A) + j, col("wood:0"));
    solid(wallBrush, x - 6, y - 10, 12, 7, 3, (i, j) => col(i === 0 || j === 0 || i === 12 * A - 1 ? "wood:4" : "sand:2"), (i) => col(i % (3 * A) === 0 ? "wood:1" : "wood:3"));
  }
  for (const [x, y] of c.lamps) lamp(wallBrush, x, y);
  for (const p of c.flags) for (const u of [-13, 0, 13]) flag(wallBrush, ...at(lines.wall, middleOf(post, p) + u), u);
  for (const p of c.traps) spikes(brush, c, lines.wall, post, p, cell, within);
  if (c.mast) mast(roof, c);
  if (c.stakes) stakes(brush, c.stakes);
  return out;
}

function lamp(b: Brush, x: number, y: number) {
  const { A } = b, X = Math.round(x * A), Y = Math.round(y * A), r = A > 1 ? 2 : 1;
  for (let k = 0; k < 5 * A; k++) b.put(X, Y - 5 * A + k, col("ink:2"));
  for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) if (Math.abs(i) + Math.abs(j) < 2 * r + 2) b.put(X + i, Y - 5 * A + j, col(Math.abs(i) > r || Math.abs(j) > r ? "ink:2" : Math.abs(i) + Math.abs(j) < r ? "gold:4" : "gold:3"));
}

/** A bit of red cloth on a stick, stuck in the wall where it gave way. */
function flag(b: Brush, x: number, y: number, k: number) {
  const { A } = b, X = Math.round(x * A), Y = Math.round((y + 2) * A), tall = 9 * A, long = 5 * A;
  for (let j = 0; j < tall; j++) b.put(X, Y - j, col("ink:2"));
  for (let j = 0; j < 4 * A; j++) for (let i = 1; i <= Math.round(long * (1 - Math.abs(j - 1.5 * A) / (3.4 * A))); i++) b.put(X + i, Y - tall + 1 + j + (i > long * 0.55 && k ? 1 : 0), col(j >= 2 * A ? "red:2" : "red:3"));
}

/** Sharp things in the ground outside one stretch of the wall. */
function spikes(b: Brush, c: CampLook, line: readonly P[], post: Post[], which: Post, cell: (x: number, y: number) => number, within: Uint8Array) {
  const { A } = b;
  for (let u = 3; u < post.length - 3; u += 6) {
    if (post[u] !== which) continue;
    const [x, y] = at(line, u), dx = x - c.middle[0], dy = y - c.middle[1], d = Math.hypot(dx, dy) || 1, X = Math.round((x + (dx / d) * 11) * A), Y = Math.round((y + (dy / d) * 11 + (dy > 0 ? 6 : 0)) * A), i = cell(X, Y);
    if (i < 0 || within[i]) continue;
    for (let k = -2 * A; k <= 2 * A; k++) {
      b.dim(X + k + 1, Y + 2 * A + 1);
      b.put(X + k, Y + k, col("wood:1"));
      b.put(X + k, Y - k, col(k > 0 ? "dust:4" : "wood:2"));
    }
  }
}

/** A mast on the highest roof they have, with a wire down it. */
function mast(b: Brush, c: CampLook) {
  const { A } = b, [x, y] = c.middle, X = Math.round(x * A), Y = Math.round((y + 34) * A);
  for (let k = 0; k < 20 * A; k++) b.put(X, Y - k, col(k % (4 * A) < A ? "dust:3" : "dust:5"));
  for (const [k, half] of [[16, 5], [12, 4], [8, 3]]) for (let i = -half * A; i <= half * A; i++) b.put(X + i, Y - k * A, col("dust:4"));
  for (let k = 1; k < 8 * A; k++) b.put(X + 1 + Math.round(k / 3), Y - 6 * A + k, col("ink:2"));
}

/** A wall that's only stakes and string so far. */
function stakes(b: Brush, ring: readonly P[]) {
  const { A } = b, line = [...ring, ring[0]].map(([x, y]) => [x * A, y * A] as P), every = A < 1 ? 5 : 12 * A;
  eachPixel(line, (x, y, d) => {
    const X = Math.round(x), Y = Math.round(y);
    b.put(X, Y, col(A < 1 && Math.floor(d) % 3 === 2 ? "gold:1" : "gold:3"));
    if (A >= 1) b.dim(X + 1, Y + 1);
  });
  if (A < 1) return;
  let next = 0;
  eachPixel(line, (x, y, d) => {
    if (d < next) return;
    next += every;
    for (let k = -2 * A; k < 3 * A; k++) for (let i = 0; i < A; i++) b.put(Math.round(x) + i, Math.round(y) + k, col(k < -A ? "wood:4" : "wood:1"));
  });
}

/** The gate, shut across the gateway or swung back into the yard: a picture, and where its corner goes (in whole-map pixels). */
export function gateOf(c: Pick<CampLook, "ring" | "gate" | "middle" | "stuff" | "tint">, A: number, open: boolean): { art: Pixels; x: number; y: number } {
  const g = linesOf(c).gate.map(([x, y]) => [x * A, y * A] as P), a = g[0], b = g[g.length - 1], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long, s = Math.sign(-uy * (c.middle[0] * A - a[0]) + ux * (c.middle[1] * A - a[1])), half = long / 2;
  // each half swings in on its own post
  const swung = (p: P, k: number): P[] => [p, [p[0] + (-uy * s * 0.94 + ux * k * 0.34) * half, p[1] + (ux * s * 0.94 + uy * k * 0.34) * half]];
  const put = new Map<string, [number, number, number]>(), done = new Map<string, string>(), wide = A > 1 ? 3 : 1, TOP = WALL.top * A, FACE = WALL.face * A;
  const [top, face, joint] = c.stuff === "yours" ? ["rust:3", "rust:1", "rust:0"] : c.stuff === "plate" ? ["dust:4", "dust:2", "cyan:2"] : ["wood:4", "wood:2", "wood:0"];
  for (const line of open ? [swung(a, 1), swung(b, -1)] : [g])
    eachPixel(line, (x, y, d) => {
      for (let i = 0; i < wide; i++) for (let k = 0; k < TOP + FACE; k++) {
        const X = Math.round(x) + i - (wide >> 1), Y = Math.round(y) + k, id = `${X},${Y}`, part = k < TOP ? "top" : "face", had = done.get(id);
        if (had === "top" || had === part) continue;
        done.set(id, part);
        put.set(id, [X, Y, col(part === "top" ? top : (d / A) % 4.5 < 1 / A ? joint : face)]);
      }
    });
  const xs = [...put.values()].map((p) => p[0]), ys = [...put.values()].map((p) => p[1]), x = Math.min(...xs) - 1, y = Math.min(...ys) - 1, art = blank(Math.max(...xs) - x + 2, Math.max(...ys) - y + 2);
  for (const [X, Y] of put.values()) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!put.has(`${X + i},${Y + j}`)) art.px[(Y + j - y) * art.w + X + i - x] = col("ink:2");
  for (const [X, Y, k] of put.values()) art.px[(Y - y) * art.w + X - x] = k;
  return { art, x, y };
}

const centre = (p: Piece): P => [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];

/** Lay a camp over a tile. */
export function layCamp(px: Uint32Array, map: GameMap, lv: Level, tx: number, ty: number, size: number, c: CampLook, sign: string, wears: Wears = DRESS.plain) {
  const A = lv.n === 1 ? 2 : lv.apu, f = lv.apu / A, ox = tx * size, oy = ty * size, { x0, y0, w, h, ink, over, shade, within, near, wall } = layOut(c, sign, A);
  if ((x0 + w) * f <= ox || x0 * f >= ox + size || (y0 + h) * f <= oy || y0 * f >= oy + size) return;
  const bare = drawGround(map, lv, ox, oy, size, size, true, wears), { pave, ped, green } = wears.ground, pale = (k: number) => k === pave || k === ped;
  dressGround(bare, wears);
  const built = new Uint8Array(size * size), mine = new Set(c.roofs), wet = wears.dip ? new Set([wears.dip.fill, wears.dip.rim, wears.dip.cracks].filter((k) => k !== null && k !== green && k !== wears.open)) : null;
  // 1 = a roof or the wall under it; 2 = one that's theirs, whichever side of the wall most of it is
  const cx = (x: number, y: number) => { const i = Math.floor(x * A) - x0, j = Math.floor(y * A) - y0; return i >= 0 && j >= 0 && i < w && j < h && within[j * w + i] === 1; };
  for (const p of map.pieces) {
    if (p.x1 * lv.apu < ox || p.x0 * lv.apu > ox + size || (p.y1 + 6) * lv.apu < oy || p.y0 * lv.apu > oy + size) continue;
    const tall = Math.max(1, Math.round(Math.min(p.lift, 5) * lv.apu)), k = !c.gone && (mine.has(p.index) || cx(...centre(p))) ? 2 : 1;
    fillRings(p.rings, lv.apu, ox, oy - tall, size, size + tall, (row, a, b) => {
      for (let d = 0; d <= tall; d++) if (row - tall + d >= 0 && row - tall + d < size) built.fill(k, (row - tall + d) * size + a, (row - tall + d) * size + b);
    });
  }
  const tint = c.gone ? null : c.tint;
  for (let y = 0; y < size; y++) {
    const j = Math.floor((oy + y) / f) - y0;
    for (let x = 0; x < size; x++) {
      const t = y * size + x, i = Math.floor((ox + x) / f) - x0;
      if (j < 0 || j >= h || i < 0 || i >= w) {
        if (tint && built[t] === 2) px[t] = tinted(tint, px[t]);
        continue;
      }
      const q = j * w + i, yard = within[q] === 1;
      let k = px[t];
      if (built[t]) {
        if (built[t] === 2 && over[q]) k = over[q];
        px[t] = tint && built[t] === 2 ? tinted(tint, k) : k;
        continue;
      }
      // the path the wall was built along has gone; inside, the ground is swept to one calm tone
      if (yard ? near[q] === 1 || (near[q] === 2 && !pale(k)) : near[q] === 1 && pale(k)) k = yard ? wears.open : bare[t];
      if (yard) k = k === green || wet?.has(k) ? wears.open : k === darker(green) ? darker(wears.open) : k;
      for (let s = 0; s < shade[q]; s++) k = darker(k);
      if (ink[q]) k = ink[q];
      else if (over[q]) k = over[q];
      px[t] = tint && yard && !wall[q] ? tinted(tint, k) : k;
    }
  }
}

/** Panels on their own roofs, in rows, as many as there are. Only from close enough to count them. */
export function layPanels(px: Uint32Array, map: GameMap, lv: Level, tx: number, ty: number, size: number, c: CampLook) {
  if (lv.far || !c.panels || !c.tint) return;
  const A = lv.apu, ox = tx * size, oy = ty * size;
  for (const s of panelSpots(map, c)) {
    if ((s[0] + 10) * A < ox || s[0] * A > ox + size || (s[1] + 7) * A < oy || s[1] * A > oy + size) continue;
    const X = Math.round(s[0] * A) - ox, Y = Math.round(s[1] * A) - oy, W = Math.round(8 * A), H = Math.round(5 * A);
    for (let j = -1; j <= H; j++)
      for (let i = -1; i <= W; i++) {
        if (X + i < 0 || Y + j < 0 || X + i >= size || Y + j >= size) continue;
        const t = (Y + j) * size + X + i, rim = i < 0 || j < 0 || i === W || j === H;
        px[t] = tinted(c.tint, rim ? col("ink:2") : j === 0 ? col("dust:4") : i % Math.max(2, Math.round(2.7 * A)) === 0 || (A > 1 && j % (2.5 * A) === 0) ? col("denim:0") : col("denim:1"));
      }
  }
}
const spots = new Map<string, P[]>();
function panelSpots(map: GameMap, c: CampLook): P[] {
  const key = `${c.id}|${c.roofs.join()}|${c.panels}`, had = spots.get(key);
  if (had) return had;
  const out: P[] = [], on = (rings: readonly Float64Array[], x: number, y: number) => {
    let is = false;
    for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) is = !is;
    return is;
  };
  for (const p of map.pieces.filter((x) => c.roofs.includes(x.index)).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0)))
    for (let y = p.y0 + 2; y < p.y1 - 6 && out.length < c.panels; y += 7)
      for (let x = p.x0 + 2; x < p.x1 - 9 && out.length < c.panels; x += 9.5)
        if ([[0, 0], [8, 0], [0, 5], [8, 5], [4, 2]].every(([a, b]) => on(p.rings, x + a, y + b))) out.push([x, y]);
  spots.set(key, out);
  return out;
}
