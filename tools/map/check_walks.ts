// Walk thousands of random trips across a map and check that nobody ever gets stuck (bible 15, to do 37).
//
// usage: npx vite-node tools/map/check_walks.ts [NAME] [TRIPS]
//
// 1. Every trip finds a route, and every trip to a place in the same walkable area gets all the way there.
// 2. No route passes through a building as drawn (its roof and the wall hanging below it), or comes closer than a
//    quarter of a metre to one.
// 3. No silly detours: in squares of the town, the routes are compared with the best possible route found the slow
//    way, on a grid of 25 cm squares, counting the kinds of ground the same way.
import { readFileSync } from "fs";
import { gunzipSync } from "zlib";
import { decodeNav, findRoute, locate, nearest, routeLength, COST, type Nav } from "../../src/walk/nav";
import { fillRings } from "../../src/map/raster";
import { WALL_CAP } from "../../src/map/render";

const NAME = process.argv[2] ?? "marlbrook";
const TRIPS = Number(process.argv[3] ?? 20000);
const root = new URL("../../public/maps/", import.meta.url);
const nav = decodeNav(new Uint8Array(gunzipSync(readFileSync(new URL(`${NAME}.nav.gz`, root)))));
const map = JSON.parse(readFileSync(new URL(`${NAME}.json`, root), "utf8"));

let seed = 2187;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---- the walking map's areas
const area = new Float64Array(nav.nt);
let total = 0;
for (let t = 0; t < nav.nt; t++) {
  const [a, b, c] = [nav.tri[t * 3], nav.tri[t * 3 + 1], nav.tri[t * 3 + 2]];
  area[t] = Math.abs((nav.vx[b] - nav.vx[a]) * (nav.vy[c] - nav.vy[a]) - (nav.vy[b] - nav.vy[a]) * (nav.vx[c] - nav.vx[a])) / 2;
  total += area[t];
}
const compArea = new Map<number, number>();
for (let t = 0; t < nav.nt; t++) compArea.set(nav.comp[t], (compArea.get(nav.comp[t]) ?? 0) + area[t]);
const comps = [...compArea.entries()].sort((a, b) => b[1] - a[1]);
const m2 = (u2: number) => u2 / 4; // square units to square metres
console.log(`walking map: ${nav.nt} triangles, ${(m2(total) / 1e6).toFixed(2)} km² walkable, ${comps.length} separate areas`);
console.log(`  largest ${(100 * comps[0][1] / total).toFixed(2)}% of it; the rest: ${comps.slice(1).map(([, a]) => `${m2(a).toFixed(0)} m²`).join(", ")}`);

// a random point on the walking map, every square metre equally likely
const cum = new Float64Array(nav.nt);
for (let t = 0, s = 0; t < nav.nt; t++) cum[t] = s += area[t];
function randomSpot(): [number, number] {
  const r = rand() * total;
  let lo = 0, hi = nav.nt - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < r) lo = mid + 1;
    else hi = mid;
  }
  const [a, b, c] = [nav.tri[lo * 3], nav.tri[lo * 3 + 1], nav.tri[lo * 3 + 2]];
  let u = rand(), v = rand();
  if (u + v > 1) [u, v] = [1 - u, 1 - v];
  return [nav.vx[a] + u * (nav.vx[b] - nav.vx[a]) + v * (nav.vx[c] - nav.vx[a]), nav.vy[a] + u * (nav.vy[b] - nav.vy[a]) + v * (nav.vy[c] - nav.vy[a])];
}

// ---- the buildings as drawn, for checking routes against them: the outline of the roof, the same outline moved down
// by the wall's height (the foot of the wall), and the wall's edges joining them
const B = 32;
const bw = Math.ceil(map.w / 10 / B) + 1;
const edgeCells = new Map<number, number[]>(); // cell → flat list of x0,y0,x1,y1
const addEdge = (ax: number, ay: number, bx: number, by: number) => {
  for (let cy = Math.floor(Math.min(ay, by) / B); cy <= Math.floor(Math.max(ay, by) / B); cy++)
    for (let cx = Math.floor(Math.min(ax, bx) / B); cx <= Math.floor(Math.max(ax, bx) / B); cx++) {
      const k = cy * bw + cx;
      if (!edgeCells.has(k)) edgeCells.set(k, []);
      edgeCells.get(k)!.push(ax, ay, bx, by);
    }
};
const rings: Float64Array[][] = map.pieces.map((p: { r: number[][] }) => p.r.map((r) => Float64Array.from(r, (v) => v / 10)));
map.pieces.forEach((p: { L: number }, n: number) => {
  const L = Math.min(p.L, WALL_CAP);
  for (const r of rings[n])
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      addEdge(r[i], r[i + 1], r[j], r[j + 1]);
      addEdge(r[i], r[i + 1] + L, r[j], r[j + 1] + L);
      addEdge(r[i], r[i + 1], r[i], r[i + 1] + L);
    }
});
function segDist(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number {
  const cr = (ux: number, uy: number, vx: number, vy: number) => ux * vy - uy * vx;
  const d1 = cr(bx - ax, by - ay, cx - ax, cy - ay), d2 = cr(bx - ax, by - ay, dx - ax, dy - ay);
  const d3 = cr(dx - cx, dy - cy, ax - cx, ay - cy), d4 = cr(dx - cx, dy - cy, bx - cx, by - cy);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  const pd = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => {
    const ex = rx - qx, ey = ry - qy, l2 = ex * ex + ey * ey;
    const u = l2 ? Math.max(0, Math.min(1, ((px - qx) * ex + (py - qy) * ey) / l2)) : 0;
    return Math.hypot(px - qx - u * ex, py - qy - u * ey);
  };
  return Math.min(pd(ax, ay, cx, cy, dx, dy), pd(bx, by, cx, cy, dx, dy), pd(cx, cy, ax, ay, bx, by), pd(dx, dy, ax, ay, bx, by));
}
/** how close a route comes to any building wall, in units (checked within 2 units) */
function closestWall(pts: number[]): number {
  let best = Infinity;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, ay, bx, by] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
    const seen = new Set<number>();
    for (let cy = Math.floor((Math.min(ay, by) - 2) / B); cy <= Math.floor((Math.max(ay, by) + 2) / B); cy++)
      for (let cx = Math.floor((Math.min(ax, bx) - 2) / B); cx <= Math.floor((Math.max(ax, bx) + 2) / B); cx++) {
        const k = cy * bw + cx;
        if (seen.has(k)) continue;
        seen.add(k);
        const e = edgeCells.get(k);
        if (e) for (let j = 0; j < e.length; j += 4) best = Math.min(best, segDist(ax, ay, bx, by, e[j], e[j + 1], e[j + 2], e[j + 3]));
      }
  }
  return best;
}

// ---- 1 and 2: random trips
let found = 0, exactOk = 0, sameArea = 0, offMap = 0, nearWall = 0, worstWall = Infinity, wrongEnd = 0;
let timeSum = 0, timeMax = 0, lenSum = 0;
const t0 = performance.now();
for (let n = 0; n < TRIPS; n++) {
  const [sx, sy] = randomSpot();
  let gx: number, gy: number;
  if (n % 4 !== 0) {
    // three in four somewhere near (within 300 m), as a tap on the screen would be; the place can be anything:
    // a street, a garden, a roof, the water; the rest anywhere on the map
    const a = rand() * Math.PI * 2, d = rand() * 600;
    gx = sx + Math.cos(a) * d;
    gy = sy + Math.sin(a) * d;
  } else {
    gx = rand() * (map.w / 10);
    gy = rand() * (map.h / 10);
  }
  const t1 = performance.now();
  const r = findRoute(nav, sx, sy, gx, gy);
  const dt = performance.now() - t1;
  timeSum += dt;
  timeMax = Math.max(timeMax, dt);
  if (!r) continue;
  found++;
  lenSum += routeLength(r.pts);
  const gt = locate(nav, gx, gy), st = locate(nav, sx, sy);
  if (gt >= 0 && nav.comp[gt] === nav.comp[st]) {
    sameArea++;
    if (r.exact) exactOk++;
  }
  const want = nearest(nav, gx, gy, nav.comp[st])!;
  const end = r.pts.slice(-2);
  if (Math.hypot(end[0] - want.x, end[1] - want.y) > 1e-6) wrongEnd++;
  // every 10 cm along the route is on the walking map (or within a centimetre of its edge)
  let off = false;
  for (let i = 0; i + 3 < r.pts.length && !off; i += 2) {
    const len = Math.hypot(r.pts[i + 2] - r.pts[i], r.pts[i + 3] - r.pts[i + 1]);
    const k = Math.max(1, Math.ceil(len / 0.2));
    for (let j = 0; j <= k; j++) {
      const x = r.pts[i] + ((r.pts[i + 2] - r.pts[i]) * j) / k, y = r.pts[i + 1] + ((r.pts[i + 3] - r.pts[i + 1]) * j) / k;
      if (locate(nav, x, y) >= 0) continue;
      const q = nearest(nav, x, y)!;
      if (Math.hypot(q.x - x, q.y - y) > 0.01) {
        off = true;
        break;
      }
    }
  }
  if (off) offMap++;
  const w = closestWall(r.pts);
  worstWall = Math.min(worstWall, w);
  if (w < 0.5) nearWall++;
}
const secs = (performance.now() - t0) / 1000;
console.log(`\n${TRIPS} random trips (${secs.toFixed(0)} s):`);
console.log(`  found a route: ${found} of ${TRIPS}`);
console.log(`  trips to a place in the same area that got all the way there: ${exactOk} of ${sameArea}`);
console.log(`  trips that stopped somewhere other than the nearest reachable spot: ${wrongEnd}`);
console.log(`  routes leaving the walking map: ${offMap}`);
console.log(`  routes within 25 cm of a building: ${nearWall} (closest any route came: ${(worstWall / 2).toFixed(2)} m)`);
console.log(`  average route ${(lenSum / found / 2).toFixed(0)} m; finding it took ${(timeSum / TRIPS).toFixed(1)} ms on average, ${timeMax.toFixed(0)} ms at most`);

// ---- 3: detours, against the best route on a fine grid
const WINDOWS = 12, STARTS = 8, GOALS = 50, CELLU = 0.5, SIDE = 400; // a window is 200 m across, squares 25 cm
const N = SIDE / CELLU;
const ratios: number[] = [];
const worst: { ratio: number; from: number[]; to: number[]; route: number; best: number }[] = [];
const tw = performance.now();
for (let w = 0; w < WINDOWS; w++) {
  // a window centred on a random building, so it lands in the town
  const p = rings[Math.floor(rand() * rings.length)][0];
  const ox = Math.max(0, Math.min(map.w / 10 - SIDE, p[0] - SIDE / 2)), oy = Math.max(0, Math.min(map.h / 10 - SIDE, p[1] - SIDE / 2));
  // each square's cost: the cheapest kind of ground covering its centre (blocked if none)
  const cost = new Float32Array(N * N).fill(Infinity);
  for (let t = 0; t < nav.nt; t++) {
    const [a, b, c] = [nav.tri[t * 3], nav.tri[t * 3 + 1], nav.tri[t * 3 + 2]];
    if (Math.max(nav.vx[a], nav.vx[b], nav.vx[c]) < ox || Math.min(nav.vx[a], nav.vx[b], nav.vx[c]) > ox + SIDE) continue;
    if (Math.max(nav.vy[a], nav.vy[b], nav.vy[c]) < oy || Math.min(nav.vy[a], nav.vy[b], nav.vy[c]) > oy + SIDE) continue;
    const ring = Float64Array.of(nav.vx[a], nav.vy[a], nav.vx[b], nav.vy[b], nav.vx[c], nav.vy[c]);
    const k = COST[nav.kind[t]];
    fillRings([ring], 1 / CELLU, ox / CELLU, oy / CELLU, N, N, (row, x0, x1) => {
      for (let i = row * N + x0; i < row * N + x1; i++) if (k < cost[i]) cost[i] = k;
    });
  }
  const moves: [number, number][] = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if ((dx === 0 && dy === 0) || (Math.abs(dx) === 2 && Math.abs(dy) !== 1) || (Math.abs(dy) === 2 && Math.abs(dx) !== 1)) continue;
    moves.push([dx, dy]);
  }
  for (let s = 0; s < STARTS; s++) {
    let sx = 0, sy = 0, si = -1;
    for (let tries = 0; tries < 200 && si < 0; tries++) {
      const cx = Math.floor(rand() * N), cy = Math.floor(rand() * N);
      if (cost[cy * N + cx] < Infinity) {
        si = cy * N + cx;
        sx = ox + (cx + 0.5) * CELLU;
        sy = oy + (cy + 0.5) * CELLU;
      }
    }
    if (si < 0) continue;
    // Dijkstra on the grid, 16 directions (straight, diagonal and knight's moves), so it's close to a free line
    const dist = new Float64Array(N * N).fill(Infinity);
    dist[si] = 0;
    const hf: number[] = [0], hv: number[] = [si];
    const push = (f: number, v: number) => {
      let i = hf.length;
      hf.push(f);
      hv.push(v);
      while (i > 0) {
        const pi = (i - 1) >> 1;
        if (hf[pi] <= f) break;
        hf[i] = hf[pi];
        hv[i] = hv[pi];
        i = pi;
      }
      hf[i] = f;
      hv[i] = v;
    };
    const pop = () => {
      const top = hv[0], tf = hf[0];
      const f = hf.pop()!, v = hv.pop()!;
      if (hf.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= hf.length) break;
          if (c + 1 < hf.length && hf[c + 1] < hf[c]) c++;
          if (hf[c] >= f) break;
          hf[i] = hf[c];
          hv[i] = hv[c];
          i = c;
        }
        hf[i] = f;
        hv[i] = v;
      }
      return [tf, top];
    };
    while (hf.length) {
      const [d, v] = pop();
      if (d > dist[v]) continue;
      const x = v % N, y = (v / N) | 0;
      for (const [dx, dy] of moves) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const u = ny * N + nx;
        if (cost[u] === Infinity) continue;
        // a knight's move also needs the two squares it passes
        if (Math.abs(dx) + Math.abs(dy) === 3) {
          const ax = x + Math.sign(dx) * (Math.abs(dx) === 2 ? 1 : 0), ay = y + Math.sign(dy) * (Math.abs(dy) === 2 ? 1 : 0);
          const bx = x + Math.sign(dx), by = y + Math.sign(dy);
          if (cost[ay * N + ax] === Infinity || cost[by * N + bx] === Infinity) continue;
        } else if (dx && dy && (cost[y * N + nx] === Infinity || cost[ny * N + x] === Infinity)) continue;
        const nd = d + Math.hypot(dx, dy) * CELLU * (cost[v] + cost[u]) / 2;
        if (nd < dist[u]) {
          dist[u] = nd;
          push(nd, u);
        }
      }
    }
    for (let g = 0; g < GOALS; g++) {
      let gi = -1;
      for (let tries = 0; tries < 200 && gi < 0; tries++) {
        const i = Math.floor(rand() * N * N);
        if (dist[i] < Infinity && dist[i] > 20) gi = i;
      }
      if (gi < 0) continue;
      const gx = ox + ((gi % N) + 0.5) * CELLU, gy = oy + (((gi / N) | 0) + 0.5) * CELLU;
      const r = findRoute(nav, sx, sy, gx, gy);
      if (!r || !r.exact) continue;
      const ratio = r.cost / dist[gi];
      ratios.push(ratio);
      worst.push({ ratio, from: [sx, sy], to: [gx, gy], route: r.cost, best: dist[gi] });
    }
  }
}
ratios.sort((a, b) => a - b);
worst.sort((a, b) => b.ratio - a.ratio);
const q = (f: number) => ratios[Math.min(ratios.length - 1, Math.floor(f * ratios.length))];
console.log(`\ndetours: ${ratios.length} trips in ${WINDOWS} squares of 200 m (${((performance.now() - tw) / 1000).toFixed(0)} s), the route against the best on a 25 cm grid:`);
console.log(`  half are within ${((q(0.5) - 1) * 100).toFixed(1)}%, 99 in 100 within ${((q(0.99) - 1) * 100).toFixed(1)}%, the worst ${((ratios[ratios.length - 1] - 1) * 100).toFixed(1)}%`);
console.log(`  more than 10% longer: ${ratios.filter((r) => r > 1.1).length}; more than 25% longer: ${ratios.filter((r) => r > 1.25).length}`);
console.log("  worst:", JSON.stringify(worst.slice(0, 5).map((w) => ({ ...w, ratio: +w.ratio.toFixed(3), from: w.from.map((v) => +v.toFixed(1)), to: w.to.map((v) => +v.toFixed(1)) }))));
