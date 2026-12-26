// Finding a person's way across the real map (bible 15: movement on real streets is the riskiest system).
// The walking map is the open ground between the drawn buildings and deep water, kept half a person's width
// clear of both, cut into triangles (tools/map/build_map.py). A route is found in two steps: first which
// triangles to pass through (A*, weighing how much a person minds each kind of ground), then the tightest line
// through them, like pulling a string taut (the "funnel"). Pure: map in, route out.

/** How much a person minds each kind of ground: they keep to streets and cut across open ground only when it is
 *  clearly shorter; wading is slow, so they avoid it unless it saves a long way round. */
export const COST = [1, 1.25, 2.5];
/** How fast they go on each kind of ground, against their normal pace. */
export const PACE = [1, 1, 0.4];
export const enum Kind {
  Street = 0,
  Open = 1,
  Wade = 2,
}

/** The walking map as it's kept in its file: corners, triangles (three corners each, all turning the same way) and what
 *  kind of ground each one is. */
export interface Ground {
  vx: Float64Array;
  vy: Float64Array;
  tri: Int32Array;
  kind: Uint8Array;
}

export interface Nav {
  nv: number;
  nt: number;
  vx: Float64Array;
  vy: Float64Array;
  /** three corners per triangle, all turning the same way (positive cross product in map coordinates) */
  tri: Int32Array;
  kind: Uint8Array;
  /** for side k of triangle t (corner k to corner k+1): the triangle across it, or -1 at the edge of the walking map */
  nbr: Int32Array;
  /** which separate walkable area each triangle belongs to (areas cut off from each other by buildings or water) */
  comp: Int32Array;
  /** side midpoints, where a route crosses from one triangle to the next */
  mx: Float64Array;
  my: Float64Array;
  cell: number;
  gw: number;
  gh: number;
  cellStart: Int32Array;
  cellTris: Int32Array;
  /** points along each side where a route may cross it (several, so a long thin triangle isn't judged by the
   *  middle of its long side): side s has points first[s] to first[s + 1] - 1, evenly from its start to its end */
  first: Int32Array;
  sideOf: Int32Array;
  px: Float32Array;
  py: Float32Array;
  /** scratch paper for a search, one entry per crossing point; `count` = how many searches there have been */
  search: { g: Float64Array; from: Int32Array; seen: Uint32Array; count: number };
  /** the same ground as the dead find it: your gates are shut to them */
  theirs?: Nav;
}

/** Crossing points along a side: its two ends (where routes bend round corners), and about every 5 m between them
 *  on a long side (at most twelve), so a long straight edge, like a road's beside a field, can be crossed anywhere. */
const SPACING = 10, MAX_POINTS = 12;

const CELL = 16; // the lookup grid's square, in map units (8 m)

/** Read a walking map file (already un-gzipped). */
export const decodeNav = (bytes: Uint8Array): Nav => buildNav(readGround(bytes));

export function readGround(bytes: Uint8Array): Ground {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== "NAV2") throw new Error("not a walking map");
  const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true);
  let off = 12;
  const runs = (n: number) => {
    const out = new Int32Array(n);
    for (let i = 0; i < n; i++, off += 4) out[i] = dv.getInt32(off, true);
    return out;
  };
  const dx = runs(nv), dy = runs(nv), t0 = runs(nt), t1 = runs(nt), t2 = runs(nt);
  const kind = bytes.slice(off, off + nt);
  const vx = new Float64Array(nv), vy = new Float64Array(nv);
  let x = 0, y = 0;
  for (let i = 0; i < nv; i++) {
    x += dx[i];
    y += dy[i];
    vx[i] = x / 1000;
    vy[i] = y / 1000;
  }
  const tri = new Int32Array(nt * 3);
  let a = 0;
  for (let t = 0; t < nt; t++) {
    a += t0[t];
    tri[t * 3] = a;
    tri[t * 3 + 1] = a + t1[t];
    tri[t * 3 + 2] = a + t2[t];
  }
  return { vx, vy, tri, kind };
}

/** Which separate area each triangle belongs to, going by its neighbours. */
export function areas(nbr: Int32Array): Int32Array {
  const nt = nbr.length / 3, comp = new Int32Array(nt).fill(-1), stack = new Int32Array(nt);
  let n = 0;
  for (let t = 0; t < nt; t++) {
    if (comp[t] >= 0) continue;
    let sp = 0;
    stack[sp++] = t;
    comp[t] = n;
    while (sp > 0) {
      const u = stack[--sp];
      for (let k = 0; k < 3; k++) {
        const w = nbr[u * 3 + k];
        if (w >= 0 && comp[w] < 0) {
          comp[w] = n;
          stack[sp++] = w;
        }
      }
    }
    n++;
  }
  return comp;
}

/** Put a walking map together from its ground: neighbours, areas and the lookup grid. */
export function buildNav({ vx, vy, tri, kind }: Ground): Nav {
  const nv = vx.length, nt = tri.length / 3;
  const nbr = new Int32Array(nt * 3).fill(-1);
  const open = new Map<number, number>();
  for (let s = 0; s < nt * 3; s++) {
    const a = tri[s], b = tri[s - (s % 3) + ((s % 3) + 1) % 3];
    const key = a < b ? a * nv + b : b * nv + a;
    const other = open.get(key);
    if (other === undefined) open.set(key, s);
    else {
      nbr[s] = (other / 3) | 0;
      nbr[other] = (s / 3) | 0;
      open.delete(key);
    }
  }
  const comp = areas(nbr);
  const first = new Int32Array(nt * 3 + 1);
  for (let s = 0; s < nt * 3; s++) {
    let n = 0;
    if (nbr[s] >= 0) {
      const a = tri[s], b = tri[s - (s % 3) + ((s % 3) + 1) % 3];
      n = Math.min(MAX_POINTS, 2 + Math.floor(Math.hypot(vx[b] - vx[a], vy[b] - vy[a]) / SPACING));
    }
    first[s + 1] = first[s] + n;
  }
  const np = first[nt * 3];
  const sideOf = new Int32Array(np), px = new Float32Array(np), py = new Float32Array(np);
  for (let s = 0; s < nt * 3; s++) {
    const n = first[s + 1] - first[s];
    const a = tri[s], b = tri[s - (s % 3) + ((s % 3) + 1) % 3];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      sideOf[first[s] + i] = s;
      px[first[s] + i] = vx[a] + (vx[b] - vx[a]) * u;
      py[first[s] + i] = vy[a] + (vy[b] - vy[a]) * u;
    }
  }
  const mx = new Float64Array(nt * 3), my = new Float64Array(nt * 3);
  for (let s = 0; s < nt * 3; s++) {
    const a = tri[s], b = tri[s - (s % 3) + ((s % 3) + 1) % 3];
    mx[s] = (vx[a] + vx[b]) / 2;
    my[s] = (vy[a] + vy[b]) / 2;
  }
  let maxX = 0, maxY = 0;
  for (let i = 0; i < nv; i++) {
    if (vx[i] > maxX) maxX = vx[i];
    if (vy[i] > maxY) maxY = vy[i];
  }
  const gw = Math.floor(maxX / CELL) + 1, gh = Math.floor(maxY / CELL) + 1;
  const count = new Int32Array(gw * gh + 1);
  const span = (t: number, each: (c: number) => void) => {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
    const x0 = Math.max(0, Math.floor(Math.min(vx[a], vx[b], vx[c]) / CELL)), x1 = Math.min(gw - 1, Math.floor(Math.max(vx[a], vx[b], vx[c]) / CELL));
    const y0 = Math.max(0, Math.floor(Math.min(vy[a], vy[b], vy[c]) / CELL)), y1 = Math.min(gh - 1, Math.floor(Math.max(vy[a], vy[b], vy[c]) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) each(cy * gw + cx);
  };
  for (let t = 0; t < nt; t++) span(t, (c) => count[c + 1]++);
  for (let c = 0; c < gw * gh; c++) count[c + 1] += count[c];
  const cellTris = new Int32Array(count[gw * gh]);
  const fill = count.slice();
  for (let t = 0; t < nt; t++) span(t, (c) => (cellTris[fill[c]++] = t));
  return {
    nv, nt, vx, vy, tri, kind, nbr, comp, mx, my, cell: CELL, gw, gh, cellStart: count, cellTris,
    first, sideOf, px, py, search: { g: new Float64Array(np), from: new Int32Array(np), seen: new Uint32Array(np), count: 0 },
  };
}

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;

function inside(nav: Nav, t: number, x: number, y: number): boolean {
  const { tri, vx, vy } = nav;
  for (let k = 0; k < 3; k++) {
    const a = tri[t * 3 + k], b = tri[t * 3 + ((k + 1) % 3)];
    const ex = vx[b] - vx[a], ey = vy[b] - vy[a];
    if (cross(ex, ey, x - vx[a], y - vy[a]) < -1e-7 * (Math.abs(ex) + Math.abs(ey))) return false;
  }
  return true;
}

/** The triangle a point is in, or -1 if it isn't on the walking map. */
export function locate(nav: Nav, x: number, y: number): number {
  const cx = Math.floor(x / nav.cell), cy = Math.floor(y / nav.cell);
  if (cx < 0 || cy < 0 || cx >= nav.gw || cy >= nav.gh) return -1;
  const c = cy * nav.gw + cx;
  for (let i = nav.cellStart[c]; i < nav.cellStart[c + 1]; i++) if (inside(nav, nav.cellTris[i], x, y)) return nav.cellTris[i];
  return -1;
}

/** Like locate, but where a point sits on the line between two kinds of ground, the kind a person minds least. */
export function locateKind(nav: Nav, x: number, y: number): number {
  const cx = Math.floor(x / nav.cell), cy = Math.floor(y / nav.cell);
  if (cx < 0 || cy < 0 || cx >= nav.gw || cy >= nav.gh) return -1;
  const c = cy * nav.gw + cx;
  let best = -1;
  for (let i = nav.cellStart[c]; i < nav.cellStart[c + 1]; i++) {
    const t = nav.cellTris[i];
    if (inside(nav, t, x, y) && (best < 0 || COST[nav.kind[t]] < COST[nav.kind[best]])) best = t;
  }
  return best < 0 ? -1 : nav.kind[best];
}

/**
 * Follow a straight line across the walking map, triangle by triangle, from (x0, y0) in triangle t to (x1, y1).
 * Returns what the line weighs, or Infinity if it leaves the walking map (or the walk can't be sure it doesn't).
 */
function lineCost(nav: Nav, t: number, x0: number, y0: number, x1: number, y1: number): number {
  const { tri, vx, vy, nbr, kind } = nav;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  if (len < 1e-9) return 0;
  let cost = 0, at = 0, came = -1;
  for (let step = 0; step < nav.nt; step++) {
    if (inside(nav, t, x1, y1)) return cost + (1 - at) * len * COST[kind[t]];
    let best = -1, bestU = Infinity, bestOpen = false;
    for (let k = 0; k < 3; k++) {
      const side = t * 3 + k;
      if (came >= 0 && nbr[side] === came) continue;
      const a = tri[side], b = tri[t * 3 + ((k + 1) % 3)];
      const ex = vx[b] - vx[a], ey = vy[b] - vy[a];
      const den = cross(dx, dy, ex, ey);
      if (Math.abs(den) < 1e-12) continue;
      const u = cross(vx[a] - x0, vy[a] - y0, ex, ey) / den;
      const v = cross(vx[a] - x0, vy[a] - y0, dx, dy) / den;
      if (u < at - 1e-9 || v < -1e-9 || v > 1 + 1e-9) continue;
      const open = nbr[side] >= 0;
      // the way out is the crossing furthest along; at a corner, prefer a side that leads on
      if (best < 0 || u > bestU + 1e-9 || (Math.abs(u - bestU) <= 1e-9 && open && !bestOpen)) {
        best = side;
        bestU = u;
        bestOpen = open;
      }
    }
    if (best < 0 || !bestOpen) return Infinity;
    cost += (Math.min(1, bestU) - at) * len * COST[kind[t]];
    came = t;
    t = nbr[best];
    at = Math.min(1, bestU);
  }
  return Infinity;
}

/** Whether someone could walk straight from one point to the other without leaving the walking map. */
export function straightWay(nav: Nav, x0: number, y0: number, x1: number, y1: number): boolean {
  const t = locate(nav, x0, y0);
  return t >= 0 && lineCost(nav, t, x0, y0, x1, y1) < Infinity;
}

/**
 * Straighten a route: skip any corner where a straight line to a later point stays on the walking map and weighs
 * no more than the way it replaces (so a route along the street isn't swapped for a cut across a garden).
 */
function straighten(nav: Nav, pts: number[]): number[] {
  const n = pts.length / 2;
  if (n <= 2) return pts;
  const upTo = [0];
  for (let i = 0; i + 1 < n; i++) upTo.push(upTo[i] + alongRoute(nav, pts.slice(i * 2, i * 2 + 4)).cost);
  const out = [pts[0], pts[1]];
  let i = 0;
  while (i < n - 1) {
    let next = i + 1;
    const t = locate(nav, pts[i * 2], pts[i * 2 + 1]);
    if (t >= 0)
      for (let j = n - 1; j > i + 1; j--) {
        const c = lineCost(nav, t, pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]);
        if (c <= upTo[j] - upTo[i] + 1e-6) {
          next = j;
          break;
        }
      }
    out.push(pts[next * 2], pts[next * 2 + 1]);
    i = next;
  }
  return out;
}

/** The point of triangle t closest to (x, y). */
function closestOnTri(nav: Nav, t: number, x: number, y: number): [number, number] {
  const { tri, vx, vy } = nav;
  if (inside(nav, t, x, y)) return [x, y];
  let bx = 0, by = 0, bd = Infinity;
  for (let k = 0; k < 3; k++) {
    const a = tri[t * 3 + k], b = tri[t * 3 + ((k + 1) % 3)];
    const ex = vx[b] - vx[a], ey = vy[b] - vy[a];
    const len2 = ex * ex + ey * ey;
    let u = len2 > 0 ? ((x - vx[a]) * ex + (y - vy[a]) * ey) / len2 : 0;
    u = Math.max(0, Math.min(1, u));
    const px = vx[a] + u * ex, py = vy[a] + u * ey;
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) {
      bd = d;
      bx = px;
      by = py;
    }
  }
  return [bx, by];
}

export interface Spot {
  t: number;
  x: number;
  y: number;
}

/** The nearest point of the walking map to (x, y), within one walkable area (or any, if area is -1). */
export function nearest(nav: Nav, x: number, y: number, area = -1): Spot | null {
  const t = locate(nav, x, y);
  if (t >= 0 && (area < 0 || nav.comp[t] === area)) return { t, x, y };
  const cx = Math.floor(x / nav.cell), cy = Math.floor(y / nav.cell);
  let best: Spot | null = null, bd = Infinity;
  const maxR = Math.max(nav.gw, nav.gh) + Math.abs(cx) + Math.abs(cy);
  for (let r = 0; r <= maxR; r++) {
    // every cell on the ring r squares out; nothing past it can be nearer than (r - 1) squares
    if (best && Math.sqrt(bd) <= (r - 1) * nav.cell) break;
    for (let gy = cy - r; gy <= cy + r; gy++) {
      if (gy < 0 || gy >= nav.gh) continue;
      const edge = gy === cy - r || gy === cy + r;
      for (let gx = cx - r; gx <= cx + r; gx += edge ? 1 : 2 * r || 1) {
        if (gx < 0 || gx >= nav.gw) continue;
        const c = gy * nav.gw + gx;
        for (let i = nav.cellStart[c]; i < nav.cellStart[c + 1]; i++) {
          const u = nav.cellTris[i];
          if (area >= 0 && nav.comp[u] !== area) continue;
          const [px, py] = closestOnTri(nav, u, x, y);
          const d = (px - x) ** 2 + (py - y) ** 2;
          if (d < bd) {
            bd = d;
            best = { t: u, x: px, y: py };
          }
        }
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------- which triangles: A* across their sides

class Heap {
  f = new Float64Array(1024);
  v = new Int32Array(1024);
  n = 0;
  push(f: number, v: number) {
    if (this.n === this.f.length) {
      const f2 = new Float64Array(this.n * 2), v2 = new Int32Array(this.n * 2);
      f2.set(this.f);
      v2.set(this.v);
      this.f = f2;
      this.v = v2;
    }
    let i = this.n++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.f[p] <= f) break;
      this.f[i] = this.f[p];
      this.v[i] = this.v[p];
      i = p;
    }
    this.f[i] = f;
    this.v[i] = v;
  }
  /** the key of the entry pop() last returned */
  key = 0;
  pop(): number {
    const top = this.v[0];
    this.key = this.f[0];
    const f = this.f[--this.n], v = this.v[this.n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= this.n) break;
      if (c + 1 < this.n && this.f[c + 1] < this.f[c]) c++;
      if (this.f[c] >= f) break;
      this.f[i] = this.f[c];
      this.v[i] = this.v[c];
      i = c;
    }
    this.f[i] = f;
    this.v[i] = v;
    return top;
  }
}

/** Somewhere a way shouldn't go, if there's any other. */
export interface Off {
  x: number;
  y: number;
  r: number;
}
const BARRED = 2500; // what it costs to cross it all the same, in map units
/** Which triangles have any of it in them. */
function offIn(nav: Nav, off: readonly Off[]): Map<number, Off[]> {
  const out = new Map<number, Off[]>();
  for (const o of off)
    for (let gy = Math.max(0, Math.floor((o.y - o.r) / nav.cell)); gy <= Math.min(nav.gh - 1, (o.y + o.r) / nav.cell); gy++)
      for (let gx = Math.max(0, Math.floor((o.x - o.r) / nav.cell)); gx <= Math.min(nav.gw - 1, (o.x + o.r) / nav.cell); gx++) {
        const c = gy * nav.gw + gx;
        for (let i = nav.cellStart[c]; i < nav.cellStart[c + 1]; i++) {
          const l = out.get(nav.cellTris[i]);
          if (!l) out.set(nav.cellTris[i], [o]);
          else if (l[l.length - 1] !== o) l.push(o);
        }
      }
  return out;
}
/** Does going straight from one point to another cross it? */
function crosses(o: Off, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, u = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return (x0 + dx * u - o.x) ** 2 + (y0 + dy * u - o.y) ** 2 < o.r ** 2;
}

/**
 * The sides crossed, in order, on the cheapest way from triangle s to triangle e (empty when s is e). A* over the
 * crossing points: from a point on one side of a triangle to any point on its other two sides is a straight line
 * across it, weighed by its kind of ground; the line from the start to the first side and from the last side to the
 * end the same way.
 */
function corridor(nav: Nav, s: number, sx: number, sy: number, e: number, ex: number, ey: number, off: readonly Off[]): { sides: number[]; by: number[] } | null {
  if (s === e) return { sides: [], by: [] };
  const { nbr, kind, first, sideOf, px, py } = nav, { g, from, seen } = nav.search;
  const stamp = ++nav.search.count;
  const GOAL = first[nav.nt * 3];
  const heap = new Heap(), barred = off.length ? offIn(nav, off) : null;
  let goalCost = Infinity, goalFrom = -1;
  const reach = (i: number, x: number, y: number, cost: number, prev: number) => {
    if (seen[i] === stamp && g[i] <= cost) return;
    seen[i] = stamp;
    g[i] = cost;
    from[i] = prev;
    heap.push(cost + Math.hypot(x - ex, y - ey), i);
  };
  const across = (t: number, x: number, y: number, cost: number, prev: number, skip: number) => {
    const w = COST[kind[t]], no = barred?.get(t);
    for (let k = 0; k < 3; k++) {
      const side = t * 3 + k;
      if (nbr[side] < 0 || nbr[side] === skip) continue;
      for (let i = first[side]; i < first[side + 1]; i++) reach(i, px[i], py[i], cost + Math.hypot(px[i] - x, py[i] - y) * w + (no?.some((o) => crosses(o, x, y, px[i], py[i])) ? BARRED : 0), prev);
    }
  };
  across(s, sx, sy, 0, -1, -1);
  while (heap.n > 0) {
    const i = heap.pop();
    if (i === GOAL) break;
    const x = px[i], y = py[i];
    if (heap.key > g[i] + Math.hypot(x - ex, y - ey) + 1e-6) continue; // a better way here was found since
    const side = sideOf[i];
    const u = nbr[side], back = (side / 3) | 0;
    if (u === e) {
      const total = g[i] + Math.hypot(x - ex, y - ey) * COST[kind[e]];
      if (total < goalCost) {
        goalCost = total;
        goalFrom = i;
        heap.push(total, GOAL);
      }
      continue;
    }
    across(u, x, y, g[i], i, back);
  }
  if (goalFrom < 0) return null;
  const l: number[] = [];
  for (let i = goalFrom; i >= 0; i = from[i]) l.push(i);
  l.reverse();
  return { sides: l.map((i) => sideOf[i]), by: l.flatMap((i) => [px[i], py[i]]) };
}
/** Pull a way straight wherever it can be, without cutting across anywhere it went round. */
function pulled(nav: Nav, pts: number[], off: readonly Off[]): number[] {
  const n = pts.length / 2, out = [pts[0], pts[1]];
  for (let i = 0; i < n - 1; ) {
    let j = i + 1;
    const x = pts[2 * i], y = pts[2 * i + 1];
    for (let m = Math.min(n - 1, i + 48); m > i + 1; m--)
      if (straightWay(nav, x, y, pts[2 * m], pts[2 * m + 1]) && !off.some((o) => crosses(o, x, y, pts[2 * m], pts[2 * m + 1]))) {
        j = m;
        break;
      }
    out.push(pts[2 * j], pts[2 * j + 1]);
    i = j;
  }
  return out;
}

// ---------------------------------------------------------------- the tightest line: the funnel

/**
 * The shortest line from start to goal through a row of gaps ("portals"), each given as its two ends: p, the end on
 * the positive side of the way through (cross product of the way and the point > 0), and n, the end on the other.
 */
export function funnel(sx: number, sy: number, portals: number[][], gx: number, gy: number): number[] {
  const ps = portals.concat([[gx, gy, gx, gy]]);
  const out = [sx, sy];
  let ax = sx, ay = sy, px = sx, py = sy, nx = sx, ny = sy;
  let ia = -1, ip = -1, inn = -1;
  const same = (x1: number, y1: number, x2: number, y2: number) => Math.abs(x1 - x2) < 1e-9 && Math.abs(y1 - y2) < 1e-9;
  for (let i = 0; i < ps.length; i++) {
    const [qx, qy, rx, ry] = ps[i];
    // the positive side narrows?
    if (cross(px - ax, py - ay, qx - ax, qy - ay) <= 0) {
      if (same(ax, ay, px, py) || cross(nx - ax, ny - ay, qx - ax, qy - ay) > 0) {
        px = qx;
        py = qy;
        ip = i;
      } else {
        // it crossed over the other side: that corner is where the line bends
        ax = nx;
        ay = ny;
        out.push(ax, ay);
        ia = inn;
        px = nx = ax;
        py = ny = ay;
        ip = inn = ia;
        i = ia;
        continue;
      }
    }
    // the negative side narrows?
    if (cross(nx - ax, ny - ay, rx - ax, ry - ay) >= 0) {
      if (same(ax, ay, nx, ny) || cross(px - ax, py - ay, rx - ax, ry - ay) < 0) {
        nx = rx;
        ny = ry;
        inn = i;
      } else {
        ax = px;
        ay = py;
        out.push(ax, ay);
        ia = ip;
        px = nx = ax;
        py = ny = ay;
        ip = inn = ia;
        i = ia;
        continue;
      }
    }
  }
  const L = out.length;
  if (!same(out[L - 2], out[L - 1], gx, gy)) out.push(gx, gy);
  // drop repeated points
  const clean = [out[0], out[1]];
  for (let i = 2; i < out.length; i += 2)
    if (!same(out[i], out[i + 1], clean[clean.length - 2], clean[clean.length - 1])) clean.push(out[i], out[i + 1]);
  return clean;
}

export interface Route {
  /** x, y, x, y… in map units, from where they stand to where they'll stop */
  pts: number[];
  /** stretches along the route (distance from its start, in map units) where they wade, slowly: from, to, … */
  slow: number[];
  /** how much the route weighs, with the kinds of ground counted in */
  cost: number;
  /** false when the place asked for can't be reached and they go to the nearest spot they can */
  exact: boolean;
}

/** The way from where someone stands to a place on the map: the nearest spot they can reach if not the place itself. */
export function findRoute(nav: Nav, sx: number, sy: number, tx: number, ty: number, off: readonly Off[] = []): Route | null {
  const from = nearest(nav, sx, sy);
  if (!from) return null;
  const to = nearest(nav, tx, ty, nav.comp[from.t]);
  if (!to) return null;
  const found = corridor(nav, from.t, from.x, from.y, to.t, to.x, to.y, off);
  if (!found) return null;
  const portals = found.sides.map((side) => {
    const t = (side / 3) | 0, k = side % 3;
    const a = nav.tri[t * 3 + k], b = nav.tri[t * 3 + ((k + 1) % 3)];
    // leaving a triangle whose corners turn the positive way, across its side a→b: b is on the positive side
    return [nav.vx[b], nav.vy[b], nav.vx[a], nav.vy[a]];
  });
  const pts = off.length ? pulled(nav, [from.x, from.y, ...found.by, to.x, to.y], off) : straighten(nav, funnel(from.x, from.y, portals, to.x, to.y));
  const { slow, cost } = alongRoute(nav, pts);
  return { pts, slow, cost, exact: Math.hypot(to.x - tx, to.y - ty) < 1e-6 };
}

/** Walk a route in short steps to find where it wades and how much it weighs. */
export function alongRoute(nav: Nav, pts: number[]): { slow: number[]; cost: number } {
  const STEP = 0.5;
  const slow: number[] = [];
  let cost = 0, dist = 0, last = -1, wadeFrom = -1;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const x0 = pts[i], y0 = pts[i + 1], x1 = pts[i + 2], y1 = pts[i + 3];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(len / STEP));
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n;
      const found = locateKind(nav, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
      const k = found >= 0 ? found : last >= 0 ? last : Kind.Street;
      const d = dist + len * (j / n);
      if (k === Kind.Wade && wadeFrom < 0) wadeFrom = d;
      if (k !== Kind.Wade && wadeFrom >= 0) {
        slow.push(wadeFrom, d);
        wadeFrom = -1;
      }
      cost += (len / n) * COST[k];
      last = k;
    }
    dist += len;
  }
  if (wadeFrom >= 0) slow.push(wadeFrom, dist);
  return { slow, cost };
}

/** How long a route is, in map units. */
export function routeLength(pts: number[]): number {
  let d = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) d += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
  return d;
}
