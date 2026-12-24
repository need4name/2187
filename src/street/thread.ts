// The gold string on the ground and everything made of it (bible 14.2), as pixels. Points are in art pixels.

export type P = [number, number];

/** A soft line through the points: the string lies loosely on the ground. */
export function curve(pts: readonly P[], n = 14): P[] {
  if (pts.length < 3) return pts.map((p) => [...p] as P);
  const q = [pts[0], ...pts, pts[pts.length - 1]], out: P[] = [];
  for (let i = 1; i < q.length - 2; i++) {
    const [p0, p1, p2, p3] = [q[i - 1], q[i], q[i + 1], q[i + 2]];
    for (let k = 0; k < n; k++) {
      const t = k / n, at = (a: number) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  out.push([...pts[pts.length - 1]] as P);
  return out;
}

/** Every pixel step along a line, with how far along it is. */
export function eachPixel(line: readonly P[], each: (x: number, y: number, d: number) => void): void {
  let d = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [x0, y0] = line[i], [x1, y1] = line[i + 1], len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k < n; k++) each(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, d + (len * k) / n);
    d += len;
  }
  if (line.length) each(...line[line.length - 1], d);
}

/** Points x, y, x, y… to pairs, multiplied up. */
export const pairs = (line: readonly number[], k = 1): P[] => {
  const out: P[] = [];
  for (let i = 0; i + 1 < line.length; i += 2) out.push([line[i] * k, line[i + 1] * k]);
  return out;
};

/** The edge of everywhere within r of a line, in order all the way round it: how far a sound carries from the whole way. */
export function around(line: readonly P[], r: number): P[] {
  const pts = line.filter((p, i) => i === 0 || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 1e-6);
  if (pts.length === 1) pts.push([pts[0][0] + 1e-3, pts[0][1]]);
  // down one side, round the end, and back up the other
  const loop = [...pts, ...pts.slice(1, -1).reverse()], n = loop.length, out: P[] = [];
  const clear = (x: number, y: number) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], ex = pts[i + 1][0] - ax, ey = pts[i + 1][1] - ay;
      const u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
      if (Math.hypot(ax + ex * u - x, ay + ey * u - y) < r - 0.05) return false;
    }
    return true;
  };
  const put = (x: number, y: number) => {
    if (clear(x, y)) out.push([x, y]);
  };
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n], c = loop[(i + 2) % n];
    const t0 = Math.atan2(b[1] - a[1], b[0] - a[0]), t1 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    const nx = Math.cos(t0 - Math.PI / 2) * r, ny = Math.sin(t0 - Math.PI / 2) * r, len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(len));
    for (let q = 0; q <= k; q++) put(a[0] + ((b[0] - a[0]) * q) / k + nx, a[1] + ((b[1] - a[1]) * q) / k + ny);
    // round the outside of the corner
    let turn = t1 - t0;
    while (turn <= -Math.PI) turn += 2 * Math.PI;
    while (turn > Math.PI + 1e-9) turn -= 2 * Math.PI;
    if (turn > 0) {
      const m = Math.max(1, Math.ceil(turn * r));
      for (let q = 1; q < m; q++) put(b[0] + Math.cos(t0 - Math.PI / 2 + (turn * q) / m) * r, b[1] + Math.sin(t0 - Math.PI / 2 + (turn * q) / m) * r);
    }
  }
  if (out.length) out.push([...out[0]] as P);
  return out;
}

/** The same line with its corners eased, the way string bends: never more than r from the corner. */
export function soften(line: readonly P[], r: number): P[] {
  if (line.length < 3) return line.map((p) => [...p] as P);
  const out: P[] = [[...line[0]] as P];
  for (let i = 1; i + 1 < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], [cx, cy] = line[i + 1];
    const p = Math.hypot(ax - bx, ay - by), q = Math.hypot(cx - bx, cy - by), a = Math.min(r, p * 0.45), b = Math.min(r, q * 0.45);
    if (a < 0.5 || b < 0.5) {
      out.push([bx, by]);
      continue;
    }
    const x0 = bx + ((ax - bx) * a) / p, y0 = by + ((ay - by) * a) / p, x1 = bx + ((cx - bx) * b) / q, y1 = by + ((cy - by) * b) / q;
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, m = (1 - t) * (1 - t), n = 2 * t * (1 - t), o = t * t;
      out.push([m * x0 + n * bx + o * x1, m * y0 + n * by + o * y1]);
    }
  }
  out.push([...line[line.length - 1]] as P);
  return out;
}

/** Pixels to draw, in the order given: each a place and a colour. */
export class Dots {
  readonly xs: number[] = [];
  readonly ys: number[] = [];
  readonly cs: number[] = [];
  /** only pixels inside this window are kept */
  constructor(private x0: number, private y0: number, private x1: number, private y1: number, readonly fat: number) {}
  put(x: number, y: number, c: number) {
    if (x < this.x0 - this.fat || y < this.y0 - this.fat || x > this.x1 || y > this.y1) return;
    this.xs.push(x);
    this.ys.push(y);
    this.cs.push(c);
  }
}

/** The string itself: gold over its own shadow, so it reads on pale street and dark road alike. */
export function string(to: Dots, line: readonly P[], gold: number, under: number) {
  eachPixel(line, (x, y) => to.put(Math.round(x), Math.round(y) + to.fat, under));
  eachPixel(line, (x, y) => to.put(Math.round(x), Math.round(y), gold));
}

/** Ground still to be walked: the string in stitches, measured back from where they're going so they stay where they
 *  are as your people come along. `clear` = how much to leave out at the near end. */
export function stitches(to: Dots, line: readonly P[], gold: number, under: number, on: number, off: number, clear: number) {
  let total = 0;
  eachPixel(line, (_x, _y, d) => (total = d));
  eachPixel(line, (x, y, d) => {
    if (d < clear || (total - d) % (on + off) >= on) return;
    to.put(Math.round(x), Math.round(y), gold);
    to.put(Math.round(x), Math.round(y) + to.fat, under);
  });
}

/** A dashed line round everywhere a sound carries to. */
export function dashes(to: Dots, ring: readonly P[], c: number, on: number, off: number) {
  eachPixel(ring, (x, y, d) => {
    if (d % (on + off) < on) to.put(Math.round(x), Math.round(y), c);
  });
}

/** Where the string is tied. */
export function knot(put: (x: number, y: number, c: number) => void, x: number, y: number, gold: [number, number, number]) {
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) <= 3) put(x + i, y + j, gold[0]);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(x + i, y + j, j < 0 || i < 0 ? gold[2] : gold[1]);
}
