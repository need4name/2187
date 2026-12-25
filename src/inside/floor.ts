// The shape of a floor: what's between one tile and the next, how to get somewhere, how far a sound carries and what
// can be seen from where. Pure sums over the plain data in types.ts.
import type { Door, Inside } from "./types";

type Plan = Pick<Inside, "w" | "h" | "room" | "rooms" | "doors" | "things" | "glass">;

/** What's between two tiles side by side: nothing, a wall, or a door that's shut. */
export const OPEN = 0, WALL = 1, SHUT = 2, BARS = 3;
export interface Grid {
  w: number;
  h: number;
  /** what's on the right of each tile, and below it */
  right: Uint8Array;
  below: Uint8Array;
  solid: Uint8Array;
  tall: Uint8Array;
  glass: Uint8Array;
}
const kept = new WeakMap<object, { sign: string; grid: Grid }>();
/** Worked out once, and again whenever a door's touched. */
export function gridOf(p: Plan): Grid {
  let sign = `${p.things.length}/${p.glass.length}/`;
  for (const d of p.doors) sign += d.gone ? "x" : d.open ? "o" : "s";
  const had = kept.get(p.room);
  if (had?.sign === sign) return had.grid;
  const { w, h, room } = p, n = w * h, g: Grid = { w, h, right: new Uint8Array(n), below: new Uint8Array(n), solid: new Uint8Array(n), tall: new Uint8Array(n), glass: new Uint8Array(n) };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      g.right[i] = x === w - 1 || room[i] !== room[i + 1] ? WALL : OPEN;
      g.below[i] = y === h - 1 || room[i] !== room[i + w] ? WALL : OPEN;
      if (room[i] < 0) g.solid[i] = g.tall[i] = 1;
    }
  for (const d of p.doors) (d.b === d.a + 1 ? g.right : g.below)[d.a] = d.gone || d.open || d.kind === "gap" ? OPEN : d.kind === "bars" ? BARS : SHUT;
  for (const t of p.things) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) {
    if (t.solid) g.solid[y * w + x] = 1;
    if (t.tall) g.tall[y * w + x] = 1;
  }
  for (const i of p.glass) g.glass[i] = 1;
  kept.set(p.room, { sign, grid: g });
  return g;
}
export const doorAt = (p: Plan, a: number, b: number): Door | undefined => p.doors.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
export const doorIs = (d: Door) => d.gone || d.open || d.kind === "gap";
/** What's between a tile and one of its four neighbours. */
export function between(g: Grid, a: number, b: number): number {
  return b === a + 1 ? g.right[a] : b === a - 1 ? g.right[b] : b === a + g.w ? g.below[a] : b === a - g.w ? g.below[b] : WALL;
}
/** The four tiles round one, that are on the board at all. */
export function sides(g: { w: number; h: number }, i: number): number[] {
  const x = i % g.w, y = (i / g.w) | 0, out: number[] = [];
  if (y > 0) out.push(i - g.w);
  if (x < g.w - 1) out.push(i + 1);
  if (y < g.h - 1) out.push(i + g.w);
  if (x > 0) out.push(i - 1);
  return out;
}
export const beside = (g: Grid, a: number, b: number) => a !== b && between(g, a, b) === OPEN;
/** Whether something on tile b can be got at from tile a: standing on it, or next to it with nothing in between. */
export const inReach = (g: Grid, a: number, b: number) => a === b || beside(g, a, b);
export const steps = (w: number, a: number, b: number) => Math.abs((a % w) - (b % w)) + Math.abs(((a / w) | 0) - ((b / w) | 0));
export const straight = (w: number, a: number, b: number) => Math.hypot((a % w) - (b % w), ((a / w) | 0) - ((b / w) | 0));

/** How far every tile is from one, in whatever `cost` counts, by the four sides. Infinity where it can't be reached. */
export function reach(g: Grid, from: readonly number[], cost: (a: number, b: number, what: number) => number, most = Infinity): { far: Float32Array; via: Int16Array } {
  const n = g.w * g.h, far = new Float32Array(n).fill(Infinity), via = new Int16Array(n).fill(-1), open: number[] = [];
  for (const f of from) {
    far[f] = 0;
    open.push(f);
  }
  // small boards: a plain list kept in order does
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (far[open[i]] < far[open[k]]) k = i;
    const a = open.splice(k, 1)[0], x = a % g.w, y = (a / g.w) | 0;
    for (let s = 0; s < 4; s++) {
      const b = s === 0 ? (y > 0 ? a - g.w : -1) : s === 1 ? (x < g.w - 1 ? a + 1 : -1) : s === 2 ? (y < g.h - 1 ? a + g.w : -1) : x > 0 ? a - 1 : -1;
      if (b < 0) continue;
      const c = far[a] + cost(a, b, between(g, a, b));
      if (c > most || c >= far[b]) continue;
      if (far[b] === Infinity) open.push(b);
      far[b] = c;
      via[b] = a;
    }
  }
  return { far, via };
}
/** The way back along `via`, from the first step to the last tile. */
export function wayBack(via: Int16Array, from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = to, k = 0; i !== from && i >= 0 && k < 600; i = via[i], k++) out.push(i);
  return out.reverse();
}

const WALLED = 5, DOORED = 2.4, CORNER = 1.41;
/** How far away everything sounds from a tile: straight across a room, muffled by a shut door, hardly at all through a wall. */
export function sound(g: Grid, from: number, most = 24): Float32Array {
  const { w, h } = g, far = new Float32Array(w * h).fill(Infinity), open = [from];
  far[from] = 0;
  const thick = (what: number) => (what === OPEN || what === BARS ? 0 : what === SHUT ? DOORED : WALLED);
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (far[open[i]] < far[open[k]]) k = i;
    const a = open.splice(k, 1)[0], x = a % w, y = (a / w) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
        const b = a + dy * w + dx, corner = dx && dy;
        const walls = corner ? Math.min(thick(between(g, a, a + dx)) + thick(between(g, a + dx, b)), thick(between(g, a, a + dy * w)) + thick(between(g, a + dy * w, b))) : thick(between(g, a, b)), c = far[a] + (corner ? CORNER : 1) + walls;
        if (c > most || c >= far[b]) continue;
        if (far[b] === Infinity) open.push(b);
        far[b] = c;
      }
  }
  return far;
}

/** Whether there's a straight look from the middle of one tile to the middle of another. */
export function sees(g: Grid, a: number, b: number): boolean {
  if (a === b) return true;
  const { w } = g, x0 = a % w, y0 = (a / w) | 0, x1 = b % w, y1 = (b / w) | 0, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 8;
  const clear = (p: number, q: number) => between(g, p, q) === OPEN || between(g, p, q) === BARS;
  let at = a;
  for (let i = 1; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n + 1e-6), y = Math.round(y0 + ((y1 - y0) * i) / n + 1e-6), to = y * w + x;
    if (to === at) continue;
    if (x !== at % w && y !== ((at / w) | 0)) {
      // past a corner: by one way round or the other
      const p = ((at / w) | 0) * w + x, q = y * w + (at % w);
      if (!((clear(at, p) && clear(p, to) && !g.tall[p]) || (clear(at, q) && clear(q, to) && !g.tall[q]))) return false;
    } else if (!clear(at, to)) return false;
    if (to !== b && g.tall[to]) return false;
    at = to;
  }
  return true;
}
