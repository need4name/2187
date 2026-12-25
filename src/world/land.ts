// Shapes on the ground: how big what's inside a wall is, how long the wall is, which side of it somewhere lies, and
// the line a longer wall would take. The new line is worked out on a grid of metres: everything it has to go round
// is filled in, gaps too narrow to be worth following are closed, and the edge is walked and straightened.
import { LOTS, NEAR, PLACES } from "./content";
import type { P, Post } from "./types";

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

/** The smallest shape with no dents in it that goes round all of these. */
function hull(points: readonly P[]): P[] {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), out: P[] = [], turn = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (const way of [p, p.slice().reverse()]) {
    const from = out.length;
    for (const q of way) {
      while (out.length >= from + 2 && turn(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
  }
  return out;
}
/** A bare spot is a bit of ground you could stand a table on. */
export const plot = ([x, y]: P): P[] => [[x - 13, y - 13], [x + 13, y - 13], [x + 13, y + 13], [x - 13, y + 13]];
/** The ground between the wall and something a way off it: it widens towards the wall, so home isn't on the end of a corridor. */
export function outTo(ring: readonly P[], shape: readonly P[]): P[] {
  const mx = shape.reduce((a, p) => a + p[0], 0) / shape.length, my = shape.reduce((a, p) => a + p[1], 0) / shape.length;
  if (inside(ring, mx, my)) return shape.slice();
  const [nx, ny] = onRing(ring, mx, my), d = apart([mx, my], [nx, ny]) || 1, ux = (nx - mx) / d, uy = (ny - my) / d, half = Math.max(16, Math.min(70, d * 0.4));
  return hull([...shape, onRing(ring, nx - uy * half, ny + ux * half), onRing(ring, nx + uy * half, ny - ux * half), [nx + ux * 8, ny + uy * 8]]);
}
/** How much of a building (its four corners) is on this side of a line, from none of it to all of it. */
export function share(ring: readonly P[], [a, b, , d]: readonly P[]): number {
  let n = 0;
  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 5; k++) {
      const u = 0.05 + i * 0.225, v = 0.05 + k * 0.225;
      if (inside(ring, a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v)) n++;
    }
  return n / 25;
}

/** Do two buildings (four corners each) stand against each other, or as good as? */
export function joined(a: readonly P[], b: readonly P[], gap = 2): boolean {
  for (const q of [a, b])
    for (let i = 0; i < 2; i++) {
      const l = apart(q[i], q[i + 1]) || 1, nx = (q[i + 1][1] - q[i][1]) / l, ny = (q[i][0] - q[i + 1][0]) / l, on = (r: readonly P[]) => r.map(([x, y]) => x * nx + y * ny), p = on(a), s = on(b);
      if (Math.max(...p) + gap < Math.min(...s) || Math.max(...s) + gap < Math.min(...p)) return false;
    }
  return true;
}

/**
 * The line a wall would take to go round everything it goes round now and some more besides: whole buildings (their
 * outlines, given a clear strip outside them) or bits of ground. Always one closed line with no knots in it, and only
 * round what joins on to what there is: `between` is the ground to take in on the way to something further off (see
 * `outTo`), and `leave` what mustn't end up inside it.
 */
export function ringRound(ring: readonly P[], more: readonly P[][], leave: readonly P[][] = [], between: readonly P[][] = [], clear = 7): P[] {
  const all = [...ring, ...more.flat(), ...between.flat()], pad = 44, step = 2;
  const x0 = Math.min(...all.map((p) => p[0])) - pad, y0 = Math.min(...all.map((p) => p[1])) - pad;
  const w = Math.ceil((Math.max(...all.map((p) => p[0])) + pad - x0) / step), h = Math.ceil((Math.max(...all.map((p) => p[1])) + pad - y0) / step);
  const on = new Uint8Array(w * h);
  const fill = (m: Uint8Array, poly: readonly P[], grow: number, as: number) => {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), g = grow + step;
    const fx = Math.max(0, Math.floor((Math.min(...xs) - g - x0) / step)), tx = Math.min(w, Math.ceil((Math.max(...xs) + g - x0) / step)), fy = Math.max(0, Math.floor((Math.min(...ys) - g - y0) / step)), ty = Math.min(h, Math.ceil((Math.max(...ys) + g - y0) / step));
    for (let y = fy; y < ty; y++)
      for (let x = fx; x < tx; x++) {
        if (m[y * w + x] === as) continue;
        const px = x0 + (x + 0.5) * step, py = y0 + (y + 0.5) * step;
        if (inside(poly, px, py)) m[y * w + x] = as;
        else if (grow > 0) {
          const [qx, qy] = onRing(poly, px, py);
          if (Math.hypot(qx - px, qy - py) <= grow) m[y * w + x] = as;
        }
      }
  };
  fill(on, ring, 0, 1);
  for (const m of more) fill(on, m, clear, 1);
  for (const m of between) fill(on, m, 0, 1);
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
  // what's to be left outside is left outside, but never by giving up what there is already, or what was asked for
  for (const m of leave) fill(shut, m, 3, 0);
  const must = new Uint8Array(w * h);
  fill(must, ring, 0, 1);
  for (const m of more) fill(must, m, 2, 1);
  for (let i = 0; i < shut.length; i++) if (must[i] || (!leave.length && on[i])) shut[i] = 1;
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
  return straighten(line, 3.5);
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
