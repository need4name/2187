// Giving the dead a wide berth (bible 15: nobody should be sent walking into danger). The way there is found by the
// streets first; then, as far as your people can see, it is bent round the dead they can see, and round any door they
// know has some asleep behind it, wherever there's room, the way anyone would walk it. Worked out on a grid of half-metre squares laid over what they can see.
import { COST, locateKind, straightWay, type Nav } from "../walk/nav";
import { extend, nearestOn } from "./lines";
import { R } from "./rules";

const HALF = Math.ceil(R.sight), W = 2 * HALF + 1; // the grid: one map unit a square, your people in the middle
/** How much worse a step is within earshot of one of the dead: of a creep, or only of a walk. */
const LOUD = 7, HEARD = 1.5;
/** They shuffle about, so stay a little further off than you strictly need to. */
const SPARE = 1.5;

/** Somewhere to keep away from. `ears` = how well they hear there: 1 out in the open, less through a wall. */
export interface Danger {
  x: number;
  y: number;
  ears: number;
}
const earshot = (d: Danger, pace: "creep" | "walk") => R.heard[pace] * d.ears + SPARE * Math.min(1, d.ears * 2);

/** Bend a way round the danger near it. Gives the same way back if none is near, or there's no better one. */
export function keepClear(nav: Nav, way: number[], dangers: readonly Danger[]): number[] {
  const [sx, sy] = way;
  if (!dangers.some((d) => nearestOn(way, d.x, d.y).d < earshot(d, "walk"))) return way;
  const x0 = sx - HALF, y0 = sy - HALF;

  // how bad each square is
  const bad = new Float32Array(W * W);
  for (const d of dangers) {
    const reach = earshot(d, "walk"), close = earshot(d, "creep");
    for (let j = Math.max(0, Math.ceil(d.y - reach - y0)); j <= Math.min(W - 1, d.y + reach - y0); j++)
      for (let i = Math.max(0, Math.ceil(d.x - reach - x0)); i <= Math.min(W - 1, d.x + reach - x0); i++) {
        const r = Math.hypot(x0 + i - d.x, y0 + j - d.y);
        if (r <= reach) bad[j * W + i] += r <= close ? LOUD : HEARD;
      }
  }
  const badAt = (x: number, y: number) => {
    const i = Math.round(x - x0), j = Math.round(y - y0);
    return i < 0 || j < 0 || i >= W || j >= W ? 0 : bad[j * W + i];
  };

  // the part of the way inside the circle they can see; the squares it passes count as open even where it only just squeezes through
  const spot = new Map<number, [number, number]>();
  let ex = sx, ey = sy, rest: number[] = [];
  walk: for (let k = 0; k + 3 < way.length; k += 2) {
    const dx = way[k + 2] - way[k], dy = way[k + 3] - way[k + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.5));
    for (let q = 1; q <= n; q++) {
      const x = way[k] + (dx * q) / n, y = way[k + 1] + (dy * q) / n;
      if (Math.hypot(x - sx, y - sy) > R.sight - 2) {
        rest = way.slice(k + 2);
        break walk;
      }
      [ex, ey] = [x, y];
      spot.set(Math.round(y - y0) * W + Math.round(x - x0), [x, y]);
    }
  }
  const start = HALF * W + HALF, goal = Math.round(ey - y0) * W + Math.round(ex - x0);
  if (goal === start) return way;
  spot.set(start, [sx, sy]);
  spot.set(goal, [ex, ey]);

  // the best way across the squares (A*)
  const kinds = new Int8Array(W * W).fill(-2);
  const kindOf = (c: number) => {
    if (kinds[c] === -2) kinds[c] = spot.has(c) ? Math.max(0, locateKind(nav, ...spot.get(c)!)) : locateKind(nav, x0 + (c % W), y0 + Math.floor(c / W));
    return kinds[c];
  };
  const best = new Float32Array(W * W).fill(Infinity), from = new Int32Array(W * W).fill(-1), done = new Uint8Array(W * W);
  const gi = goal % W, gj = Math.floor(goal / W);
  const queue = new Buckets();
  best[start] = 0;
  queue.push(0, start);
  for (let c = queue.pop(); c >= 0; c = queue.pop()) {
    if (done[c]) continue;
    done[c] = 1;
    if (c === goal) break;
    const i = c % W, j = Math.floor(c / W), here = COST[kindOf(c)] * (1 + bad[c]);
    for (let q = 0; q < 8; q++) {
      const a = i + DX[q], b = j + DY[q];
      if (a < 0 || b < 0 || a >= W || b >= W) continue;
      const to = b * W + a;
      if (done[to] || kindOf(to) < 0) continue;
      if (q >= 4 && (kindOf(j * W + a) < 0 || kindOf(b * W + i) < 0)) continue; // not across the corner of a wall
      const cost = best[c] + (q >= 4 ? Math.SQRT2 : 1) * (here + COST[kindOf(to)] * (1 + bad[to])) * 0.5;
      if (cost < best[to]) {
        best[to] = cost;
        from[to] = c;
        queue.push(cost + Math.hypot(a - gi, b - gj), to);
      }
    }
  }
  if (!done[goal]) return way;

  // pull it straight wherever that's no worse
  const pts: [number, number][] = [];
  for (let c = goal, last = -9; c >= 0; c = from[c]) {
    const turn = from[c] >= 0 ? from[c] - c : 0;
    if (turn !== last || from[c] < 0) pts.push(spot.get(c) ?? [x0 + (c % W), y0 + Math.floor(c / W)]);
    last = turn;
  }
  pts.reverse();
  const weigh = (a: [number, number], b: [number, number]) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d));
    let sum = 0;
    for (let q = 0; q < n; q++) {
      const u = (q + 0.5) / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
      sum += (d / n) * COST[Math.max(0, locateKind(nav, x, y))] * (1 + badAt(x, y));
    }
    return sum;
  };
  const upTo = [0];
  for (let k = 1; k < pts.length; k++) upTo.push(upTo[k - 1] + weigh(pts[k - 1], pts[k]));
  let out = [sx, sy];
  for (let k = 0; k < pts.length - 1; ) {
    let next = k + 1;
    for (let m = pts.length - 1; m > k + 1; m--)
      if (straightWay(nav, ...pts[k], ...pts[m]) && weigh(pts[k], pts[m]) <= (upTo[m] - upTo[k]) * 1.02 + 0.5) {
        next = m;
        break;
      }
    if (!straightWay(nav, ...pts[k], ...pts[next])) return way;
    out = extend(out, ...pts[next]);
    k = next;
  }
  for (let k = 0; k < rest.length; k += 2) out = extend(out, rest[k], rest[k + 1]);
  // only if it really is better than walking straight on
  let was = 0, now = 0;
  for (let k = 0; k + 3 < way.length; k += 2) was += weigh([way[k], way[k + 1]], [way[k + 2], way[k + 3]]);
  for (let k = 0; k + 3 < out.length; k += 2) now += weigh([out[k], out[k + 1]], [out[k + 2], out[k + 3]]);
  return now < was - 0.5 ? out : way;
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];

/** A queue that hands back the smallest first. */
class Buckets {
  private rows: number[][] = [];
  private at = 0;
  push(cost: number, c: number) {
    const b = Math.floor(cost);
    (this.rows[b] ??= []).push(c);
    if (b < this.at) this.at = b;
  }
  pop(): number {
    while (this.at < this.rows.length) {
      const row = this.rows[this.at];
      if (row?.length) return row.pop()!;
      this.at++;
    }
    return -1;
  }
}
