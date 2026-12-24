// Shapes on the ground: how big what's inside a wall is, how long the wall is, which side of it somewhere lies, and
// the line a longer wall would take. The new line is worked out on a grid of metres: everything it has to go round
// is filled in, gaps too narrow to be worth following are closed, and the edge is walked and straightened.
import { LOTS, NEAR, PLACES } from "./content";
import type { P, Post, World } from "./types";

export const area = (r: readonly P[]) => Math.abs(r.reduce((a, [x, y], i) => a + x * r[(i + 1) % r.length][1] - y * r[(i + 1) % r.length][0], 0) / 2) / 4; // square metres
export const around = (r: readonly P[]) => r.reduce((a, [x, y], i) => a + Math.hypot(r[(i + 1) % r.length][0] - x, r[(i + 1) % r.length][1] - y), 0) / 2; // metres
export function inside(r: readonly P[], x: number, y: number): boolean {
  let is = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) is = !is;
  return is;
}
export const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Which stretch of the wall something is by: the gate if it's close to it, or the side it's on. */
export function postAt(home: { middle: P; gate: P }, x: number, y: number): Post {
  if (Math.hypot(x - home.gate[0], y - home.gate[1]) < 34) return "gate";
  const dx = x - home.middle[0], dy = y - home.middle[1];
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "east" : "west") : dy > 0 ? "south" : "north";
}
/** How long each stretch is, in metres. */
export function stretches(home: { ring: readonly P[]; middle: P; gate: P }): Record<Post, number> {
  const out: Record<Post, number> = { gate: 0, north: 0, east: 0, south: 0, west: 0 };
  home.ring.forEach(([x, y], i) => {
    const [bx, by] = home.ring[(i + 1) % home.ring.length], n = Math.max(1, Math.ceil(Math.hypot(bx - x, by - y) / 4));
    for (let k = 0; k < n; k++) out[postAt(home, x + ((bx - x) * (k + 0.5)) / n, y + ((by - y) * (k + 0.5)) / n)] += Math.hypot(bx - x, by - y) / n / 2;
  });
  return out;
}

/** Where on a wall's line is closest to somewhere. */
export function onRing(ring: readonly P[], x: number, y: number): P {
  let best: P = ring[0], d = Infinity;
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], l = (bx - ax) ** 2 + (by - ay) ** 2, u = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
    const px = ax + (bx - ax) * u, py = ay + (by - ay) * u, dd = Math.hypot(px - x, py - y);
    if (dd < d) {
      d = dd;
      best = [px, py];
    }
  });
  return best;
}

/**
 * The line a wall would take to go round everything it goes round now and some more besides: whole buildings (their
 * outlines, given a clear strip outside them) or bare spots of ground. Always one closed line with no knots in it.
 */
export function ringRound(ring: readonly P[], more: readonly P[][], clear = 7): P[] {
  const all = [...ring, ...more.flat()], pad = 44, step = 2;
  const x0 = Math.min(...all.map((p) => p[0])) - pad, y0 = Math.min(...all.map((p) => p[1])) - pad;
  const w = Math.ceil((Math.max(...all.map((p) => p[0])) + pad - x0) / step), h = Math.ceil((Math.max(...all.map((p) => p[1])) + pad - y0) / step);
  const on = new Uint8Array(w * h);
  const fill = (poly: readonly P[], grow: number) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (on[y * w + x]) continue;
        const px = x0 + (x + 0.5) * step, py = y0 + (y + 0.5) * step;
        if (poly.length > 2 && inside(poly, px, py)) on[y * w + x] = 1;
        else if (grow > 0) {
          const [qx, qy] = poly.length > 1 ? onRing(poly, px, py) : poly[0];
          if (Math.hypot(qx - px, qy - py) <= grow) on[y * w + x] = 1;
        }
      }
  };
  fill(ring, 0);
  for (const m of more) fill(m, clear);
  // close it up: swell by `r`, then shrink by the same, so alleys and corners too tight for a wall are taken in
  const r = 14, near: [number, number][] = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) near.push([x, y]);
  const swell = (m: Uint8Array, want: number) => {
    const out = m.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (m[y * w + x] !== want) continue;
        const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1 || m[y * w + x - 1] !== want || m[y * w + x + 1] !== want || m[(y - 1) * w + x] !== want || m[(y + 1) * w + x] !== want;
        if (edge) for (const [dx, dy] of near) if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h) out[(y + dy) * w + x + dx] = want;
      }
    return out;
  };
  const shut = swell(swell(on, 1), 0);
  for (let i = 0; i < shut.length; i++) if (on[i]) shut[i] = 1;
  // keep only the piece the old wall is in, with no holes
  const start = Math.floor((ring.reduce((a, p) => a + p[1], 0) / ring.length - y0) / step) * w + Math.floor((ring.reduce((a, p) => a + p[0], 0) / ring.length - x0) / step);
  const keep = new Uint8Array(w * h), out = new Uint8Array(w * h);
  const flood = (from: number, m: (i: number) => boolean, mark: Uint8Array) => {
    const todo = [from];
    mark[from] = 1;
    while (todo.length) {
      const i = todo.pop()!, x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !mark[j] && m(j)) todo.push((mark[j] = 1, j));
    }
  };
  flood(start, (i) => shut[i] === 1, keep);
  flood(0, (i) => keep[i] === 0, out);
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !out[y * w + x];
  // walk the edge with the filled part on the right hand
  let sx = 0, sy = 0;
  find: for (sy = 0; sy < h; sy++) for (sx = 0; sx < w; sx++) if (full(sx, sy)) break find;
  const line: P[] = [], D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let x = sx, y = sy, d = 0;
  for (let n = 0; n < w * h; n++) {
    line.push([x0 + x * step, y0 + y * step]);
    const ahead = [[0, 0], [-1, 0], [-1, -1], [0, -1]][d], left = [[0, -1], [0, 0], [-1, 0], [-1, -1]][d]; // the squares either side of the next step
    if (full(x + left[0], y + left[1])) d = (d + 3) % 4;
    else if (!full(x + ahead[0], y + ahead[1])) d = (d + 1) % 4;
    if (full(x + left[0], y + left[1]) || full(x + ahead[0], y + ahead[1])) {
      x += D[d][0];
      y += D[d][1];
    }
    if (x === sx && y === sy) break;
  }
  return straighten(line, 5);
}

/** Leave out every corner that isn't needed to stay this close to the line. */
export function straighten(line: readonly P[], slack: number): P[] {
  if (line.length < 5) return line.slice();
  let far = 0;
  line.forEach((p, i) => {
    if (apart(p, line[0]) > apart(line[far], line[0])) far = i;
  });
  const part = (a: number, b: number): P[] => {
    let worst = 0, k = -1;
    const [ax, ay] = line[a], [bx, by] = line[b % line.length], l = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = line[i], off = Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l;
      if (off > worst) [worst, k] = [off, i];
    }
    return worst > slack ? [...part(a, k), ...part(k, b)] : [line[a]];
  };
  return [...part(0, far), ...part(far, line.length)];
}

/** Every building or place whose middle is behind a wall that runs like this. */
export const within = (ring: readonly P[]) => ({
  near: [...NEAR, ...LOTS].filter((b) => inside(ring, b.middle[0], b.middle[1])).map((b) => b.id),
  places: PLACES.filter((p) => inside(ring, p.middle[0], p.middle[1])).map((p) => p.id),
});
export const isIn = (w: World, x: number, y: number) => inside(w.home.ring, x, y);
