// Building a wall into the walking map (bible 15: gates and walls cut routes). The open ground is cut along the edges
// of whatever the wall covers and that part is taken out, so everyone goes round it, or through its gate. The dead get
// the same ground with the gate shut. Pure: ground in, ground out; worked out once, when a wall goes up.
import { areas, type Ground, type Nav } from "./nav";

export type P = readonly [number, number];
/** Something in the way: its corners, in order, with no hollows. */
export type Outline = P[];

/** What a wall built along a line covers: `deep` down the map from it, the way it's drawn, and `clear` all round. */
export function along(line: readonly P[], deep: number, clear: number): Outline[] {
  const out: Outline[] = [], r = clear / Math.cos(Math.PI / 8);
  for (let i = 0; i + 1 < line.length; i++) {
    const pts: P[] = [];
    for (const [x, y] of [line[i], line[i + 1]])
      for (const d of [0, deep]) for (let k = 0; k < 8; k++) pts.push([x + Math.cos(((k + 0.5) * Math.PI) / 4) * r, y + d + Math.sin(((k + 0.5) * Math.PI) / 4) * r]);
    out.push(hull(pts));
  }
  return out;
}

const turn = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** The outline that just fits round some points. */
function hull(pts: P[]): Outline {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P[]) => {
    const h: P[] = [];
    for (const q of list) {
      while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop();
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}

/** Is somewhere under what a wall covers? */
export const within = (o: Outline, x: number, y: number) => o.every((a, i) => turn(a, o[(i + 1) % o.length], [x, y]) >= 0);

/** One line cut across a closed one where it comes within `half` of a gate: the wall, end to end, and the gateway. */
export function parts(ring: readonly P[], gate: P, half: number): { wall: P[]; gate: P[] } {
  const n = ring.length, cuts: { i: number; u: number; out: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % n], ex = bx - ax, ey = by - ay;
    const a = ex * ex + ey * ey, b = 2 * ((ax - gate[0]) * ex + (ay - gate[1]) * ey), c = (ax - gate[0]) ** 2 + (ay - gate[1]) ** 2 - half * half, d = b * b - 4 * a * c;
    if (d <= 0) continue;
    for (const s of [-1, 1]) {
      const u = (-b + s * Math.sqrt(d)) / (2 * a);
      if (u >= 0 && u < 1) cuts.push({ i, u, out: s === 1 });
    }
  }
  const leaves = cuts.find((c) => c.out), comes = cuts.find((c) => !c.out);
  if (!leaves || !comes) throw new Error("the gate isn't on the wall");
  const at = ({ i, u }: { i: number; u: number }): P => [ring[i][0] + (ring[(i + 1) % n][0] - ring[i][0]) * u, ring[i][1] + (ring[(i + 1) % n][1] - ring[i][1]) * u];
  const from = (a: { i: number; u: number }, b: { i: number; u: number }): P[] => {
    const out = [at(a)];
    let i = a.i;
    if (i !== b.i || b.u < a.u)
      do out.push(ring[(i = (i + 1) % n)]);
      while (i !== b.i);
    return [...out, at(b)];
  };
  return { wall: from(leaves, comes), gate: from(comes, leaves) };
}

const SAME = 1e-3; // this close, two corners are one

/** The ground near the wall, as triangles that can be split. */
class Mesh {
  x: number[] = [];
  y: number[] = [];
  /** three corners each; `from` = the triangle of the whole map it's part of */
  tris: { c: [number, number, number]; from: number }[] = [];
  private sides = new Map<number, Set<number>>();
  private key = (a: number, b: number) => (a < b ? a * 0x4000000 + b : b * 0x4000000 + a);

  add(c: [number, number, number], from: number) {
    const t = this.tris.push({ c, from }) - 1;
    this.join(t);
  }
  private join(t: number) {
    const { c } = this.tris[t];
    for (let k = 0; k < 3; k++) {
      const id = this.key(c[k], c[(k + 1) % 3]), had = this.sides.get(id);
      if (had) had.add(t);
      else this.sides.set(id, new Set([t]));
    }
  }
  private part(t: number) {
    const { c } = this.tris[t];
    for (let k = 0; k < 3; k++) {
      const id = this.key(c[k], c[(k + 1) % 3]), had = this.sides.get(id)!;
      had.delete(t);
      if (!had.size) this.sides.delete(id);
    }
  }
  private point = (i: number): P => [this.x[i], this.y[i]];
  private corner(x: number, y: number): number {
    this.x.push(x);
    return this.y.push(y) - 1;
  }
  /** Put a corner on a side: the triangles either side of it each become two. */
  private split(a: number, b: number, x: number, y: number): number {
    const m = this.corner(x, y);
    for (const t of [...this.sides.get(this.key(a, b))!]) {
      const { c, from } = this.tris[t], k = c.findIndex((v, i) => (v === a && c[(i + 1) % 3] === b) || (v === b && c[(i + 1) % 3] === a));
      const p = c[k], q = c[(k + 1) % 3], r = c[(k + 2) % 3];
      this.part(t);
      this.tris[t].c = [p, m, r];
      this.join(t);
      this.add([m, q, r], from);
    }
    return m;
  }
  /** Put a corner somewhere on the ground, if there is any there. */
  private pin(p: P) {
    for (let t = 0; t < this.tris.length; t++) {
      const { c, from } = this.tris[t], { x, y } = this;
      if (Math.min(x[c[0]], x[c[1]], x[c[2]]) > p[0] || Math.max(x[c[0]], x[c[1]], x[c[2]]) < p[0] || Math.min(y[c[0]], y[c[1]], y[c[2]]) > p[1] || Math.max(y[c[0]], y[c[1]], y[c[2]]) < p[1]) continue;
      const q = c.map(this.point), off = q.map((a, k) => turn(a, q[(k + 1) % 3], p) / Math.hypot(q[(k + 1) % 3][0] - a[0], q[(k + 1) % 3][1] - a[1]));
      if (off.some((d) => d < -SAME / 10)) continue;
      if (q.some((a) => Math.hypot(a[0] - p[0], a[1] - p[1]) < SAME)) return;
      const on = off.findIndex((d) => d < SAME / 10);
      if (on >= 0) this.split(c[on], c[(on + 1) % 3], ...p);
      else {
        const m = this.corner(...p);
        this.part(t);
        this.tris[t].c = [c[0], c[1], m];
        this.join(t);
        this.add([c[1], c[2], m], from);
        this.add([c[2], c[0], m], from);
      }
      return;
    }
  }
  /** Cut the ground along a straight line, so that no triangle lies across it. */
  cut(p: P, q: P) {
    this.pin(p);
    this.pin(q);
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]), across: [number, number, number, number][] = [];
    for (const id of this.sides.keys()) {
      const a = Math.floor(id / 0x4000000), b = id % 0x4000000, da = turn(p, q, this.point(a)) / long, db = turn(p, q, this.point(b)) / long;
      if (!((da > SAME / 10 && db < -SAME / 10) || (da < -SAME / 10 && db > SAME / 10))) continue;
      const u = da / (da - db), x = this.x[a] + (this.x[b] - this.x[a]) * u, y = this.y[a] + (this.y[b] - this.y[a]) * u;
      const v = ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / (long * long);
      if (v < 0 || v > 1 || Math.hypot(x - this.x[a], y - this.y[a]) < SAME / 10 || Math.hypot(x - this.x[b], y - this.y[b]) < SAME / 10) continue;
      across.push([a, b, x, y]);
    }
    for (const [a, b, x, y] of across) this.split(a, b, x, y);
  }
  middle(t: number): P {
    const [a, b, c] = this.tris[t].c;
    return [(this.x[a] + this.x[b] + this.x[c]) / 3, (this.y[a] + this.y[b] + this.y[c]) / 3];
  }
}

/** Take what the walls cover out of the ground, and mark which of the triangles left lie in the gateway. */
export function cut(g: Ground, walls: readonly Outline[], gateway: readonly Outline[]): { ground: Ground; gate: number[] } {
  const all = [...walls, ...gateway], xs = all.flat().map((p) => p[0]), ys = all.flat().map((p) => p[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const { vx, vy, tri, kind } = g, nt = kind.length, near: number[] = [];
  for (let t = 0; t < nt; t++) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
    if (Math.max(vx[a], vx[b], vx[c]) > x0 && Math.min(vx[a], vx[b], vx[c]) < x1 && Math.max(vy[a], vy[b], vy[c]) > y0 && Math.min(vy[a], vy[b], vy[c]) < y1) near.push(t);
  }
  const m = new Mesh(), mine = new Map<number, number>(), whole: number[] = [];
  const here = (v: number) => {
    let i = mine.get(v);
    if (i === undefined) {
      mine.set(v, (i = m.x.push(vx[v]) - 1));
      m.y.push(vy[v]);
      whole.push(v);
    }
    return i;
  };
  for (const t of near) m.add([here(tri[t * 3]), here(tri[t * 3 + 1]), here(tri[t * 3 + 2])], t);
  for (const o of all) o.forEach((p, i) => m.cut(p, o[(i + 1) % o.length]));

  // back into the whole map, each piece where the triangle it came from was
  const pieces = new Map<number, number[]>(near.map((t) => [t, []]));
  m.tris.forEach((p, t) => {
    if (!walls.some((o) => within(o, ...m.middle(t)))) pieces.get(p.from)!.push(t);
  });
  const ox = [...vx], oy = [...vy], index = m.x.map((_, i) => whole[i] ?? ox.length + i - whole.length);
  for (let i = whole.length; i < m.x.length; i++) {
    ox.push(m.x[i]);
    oy.push(m.y[i]);
  }
  const outTri: number[] = [], outKind: number[] = [], gate: number[] = [];
  for (let t = 0; t < nt; t++) {
    const split = pieces.get(t);
    if (!split) {
      outTri.push(tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]);
      outKind.push(kind[t]);
      continue;
    }
    for (const p of split) {
      if (gateway.some((o) => within(o, ...m.middle(p)))) gate.push(outKind.length);
      outTri.push(...m.tris[p].c.map((i) => index[i]));
      outKind.push(kind[t]);
    }
  }
  return { ground: { vx: Float64Array.from(ox), vy: Float64Array.from(oy), tri: Int32Array.from(outTri), kind: Uint8Array.from(outKind) }, gate };
}

/** The same ground for anyone the gate is shut to. */
export function shutOut(nav: Nav, gate: readonly number[]): Nav {
  const nbr = nav.nbr.slice(), shut = new Set(gate);
  for (const t of gate)
    for (let k = t * 3; k < t * 3 + 3; k++) {
      const o = nbr[k];
      if (o < 0 || shut.has(o)) continue;
      nbr[k] = -1;
      for (let j = o * 3; j < o * 3 + 3; j++) if (nbr[j] === t) nbr[j] = -1;
    }
  return { ...nav, nbr, comp: areas(nbr) };
}
