import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import scene from "../content/street/bromsgrove.json";
import { along, cut, parts, shutOut, type P } from "./cut";
import { buildNav, findRoute, locate, nearest, readGround, routeLength, straightWay, type Ground, type Nav } from "./nav";

/** open ground, `n` squares of `size` each way, two triangles to a square */
function field(n: number, size: number): Ground {
  const vx: number[] = [], vy: number[] = [], tri: number[] = [], kind: number[] = [];
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) (vx.push(x * size), vy.push(y * size));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = y * (n + 1) + x, b = a + 1, c = a + n + 1, d = c + 1;
      tri.push(a, b, d, a, d, c);
      kind.push(0, 1);
    }
  return { vx: Float64Array.from(vx), vy: Float64Array.from(vy), tri: Int32Array.from(tri), kind: Uint8Array.from(kind) };
}
const slivers = (g: Ground) => g.kind.reduce((n, _, t) => {
  const [a, b, c] = [g.tri[t * 3], g.tri[t * 3 + 1], g.tri[t * 3 + 2]];
  return n + ((g.vx[b] - g.vx[a]) * (g.vy[c] - g.vy[a]) - (g.vy[b] - g.vy[a]) * (g.vx[c] - g.vx[a]) < 2e-6 ? 1 : 0);
}, 0);
const inside = (ring: readonly P[], x: number, y: number) => ring.reduce((c, [ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false);
const toLine = (ring: readonly P[], x: number, y: number) => Math.min(...ring.map(([ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length], u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(ax + (bx - ax) * u - x, ay + (by - ay) * u - y); }));
const size = (g: Ground | Nav, kind?: number) => {
  let sum = 0;
  for (let t = 0; t < g.kind.length; t++) {
    if (kind !== undefined && g.kind[t] !== kind) continue;
    const [a, b, c] = [g.tri[t * 3], g.tri[t * 3 + 1], g.tri[t * 3 + 2]], s = ((g.vx[b] - g.vx[a]) * (g.vy[c] - g.vy[a]) - (g.vy[b] - g.vy[a]) * (g.vx[c] - g.vx[a])) / 2;
    expect(s).toBeGreaterThan(-0.02); // still turning the right way (the map file itself has a few with no size at all)
    sum += s;
  }
  return sum;
};
/** every side is shared by one triangle or two, never met half way along by another's corner */
function tidy(nav: Nav) {
  for (let s = 0; s < nav.nt * 3; s++) {
    if (nav.nbr[s] >= 0) continue;
    const t = Math.floor(s / 3), a = nav.tri[s], b = nav.tri[t * 3 + ((s % 3) + 1) % 3], x = (nav.vx[a] + nav.vx[b]) / 2, y = (nav.vy[a] + nav.vy[b]) / 2;
    const nx = nav.vy[b] - nav.vy[a], ny = -(nav.vx[b] - nav.vx[a]), l = Math.hypot(nx, ny);
    if (l > 0.02) expect(locate(nav, x + (nx / l) * 0.005, y + (ny / l) * 0.005), `a gap at ${x},${y}`).toBe(-1);
  }
}

describe("a wall across a field", () => {
  const ring: P[] = [[30.3, 30.1], [70.2, 25.7], [75.4, 60.9], [40.6, 72.2]], gate: P = [73, 44.5], half = 6;
  const p = parts(ring, gate, half), walls = along(p.wall, 5, 0.7), gateway = along(p.gate, 5, 0);
  const g = field(10, 10), { ground, gate: shut } = cut(g, walls, gateway), nav = buildNav(ground), theirs = shutOut(nav, shut);

  it("splits the line at the gate", () => {
    expect(Math.hypot(p.wall[0][0] - gate[0], p.wall[0][1] - gate[1])).toBeCloseTo(half, 6);
    expect(p.wall[0]).toEqual(p.gate[p.gate.length - 1]);
    expect(p.gate[0]).toEqual(p.wall[p.wall.length - 1]);
    expect(p.wall.length).toBe(6);
  });
  it("takes out what the wall covers and nothing else", () => {
    let covered = 0;
    for (let x = 0.05; x < 100; x += 0.1) for (let y = 0.05; y < 100; y += 0.1) if (walls.some((o) => o.every((a, i) => (o[(i + 1) % o.length][0] - a[0]) * (y - a[1]) - (o[(i + 1) % o.length][1] - a[1]) * (x - a[0]) >= 0))) covered += 0.01;
    expect(size(ground)).toBeGreaterThan(10000 - covered - 3);
    expect(size(ground)).toBeLessThan(10000 - covered + 3);
    tidy(nav);
  });
  it("lets your people in and out by the gate, and keeps the dead out", () => {
    const way = findRoute(nav, 50, 50, 95, 20)!;
    expect(way.exact).toBe(true);
    let through = Infinity;
    for (let i = 0; i + 3 < way.pts.length; i += 2) for (let u = 0; u <= 1; u += 0.01) through = Math.min(through, Math.hypot(way.pts[i] + (way.pts[i + 2] - way.pts[i]) * u - gate[0], way.pts[i + 1] + (way.pts[i + 3] - way.pts[i + 1]) * u - gate[1]));
    expect(through).toBeLessThan(half);
    expect(findRoute(theirs, 95, 20, 50, 50)!.exact).toBe(false);
    expect(findRoute(nav, 95, 20, 50, 50)!.exact).toBe(true); // shutting the gate to them doesn't shut it to you
    expect(straightWay(nav, 65, 48, 90, 48)).toBe(true);
    expect(straightWay(theirs, 90, 48, 65, 48)).toBe(false);
  });
});

describe("your wall at the church", () => {
  const { ring, gate, middle } = scene.home, whole = readGround(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz"))));
  const p = parts(ring as unknown as P[], gate as unknown as P, 9);
  const t0 = performance.now(), { ground, gate: shut } = cut(whole, along(p.wall, 7, 0.7), along(p.gate, 7, 0)), took = performance.now() - t0;
  const nav = buildNav(ground), theirs = shutOut(nav, shut), yard = nearest(nav, middle[0], middle[1])!, chemist = [2653, 9043.7], yardful = [[2113, 9177], [2128, 9178], [2121, 9155], [2150, 9216], [2160, 9211], [2080, 9146], [2167, 9141]];

  it("is quick", () => expect(took).toBeLessThan(1500));
  it("takes away the wall's own ground and no more", () => {
    const gone = size(whole) - size(ground);
    expect(gone).toBeGreaterThan(1500); // about 600 units of wall, a few units wide
    expect(gone).toBeLessThan(5000);
    expect(shut.length).toBeGreaterThan(3);
    expect(slivers(ground)).toBe(slivers(whole)); // and it leaves no scraps
  });
  it("has one way in and out: the gate", () => {
    for (const at of yardful) {
      const out = findRoute(nav, at[0], at[1], chemist[0], chemist[1])!;
      expect(Math.hypot(out.pts[out.pts.length - 2] - chemist[0], out.pts[out.pts.length - 1] - chemist[1])).toBeLessThan(0.1);
      expect(routeLength(out.pts)).toBeLessThan(700);
      const [x, y] = findRoute(theirs, chemist[0], chemist[1], at[0], at[1])!.pts.slice(-2);
      expect(inside(ring as unknown as P[], x, y) && toLine(ring as unknown as P[], x, y) > 0.05).toBe(false);
    }
    expect(theirs.comp[yard.t]).not.toBe(theirs.comp[nearest(theirs, chemist[0], chemist[1])!.t]);
    expect(nav.comp[yard.t]).toBe(nav.comp[nearest(nav, chemist[0], chemist[1])!.t]);
  });
  it("brings the dead up to the wall when they come for someone inside", () => {
    const r = findRoute(theirs, 2230, 9120, 2150, 9150)!, [x, y] = r.pts.slice(-2);
    expect(toLine(ring as unknown as P[], x, y)).toBeLessThan(9);
  });
});
