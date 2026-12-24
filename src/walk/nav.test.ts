import { describe, expect, it } from "vitest";
import { buildNav, decodeNav, findRoute, locate, nearest, routeLength, type Nav } from "./nav";

/** A made-up walking map from rows of squares: "." street, "o" open ground, "w" water to wade, "#" blocked. */
function gridNav(rows: string[], size = 1): Nav {
  const H = rows.length, W = rows[0].length;
  const vx = new Float64Array((W + 1) * (H + 1)), vy = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
    vx[y * (W + 1) + x] = x * size;
    vy[y * (W + 1) + x] = y * size;
  }
  const tri: number[] = [], kind: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = rows[y][x];
    if (ch === "#") continue;
    const tl = y * (W + 1) + x, tr = tl + 1, bl = tl + W + 1, br = bl + 1;
    const k = ch === "." ? 0 : ch === "o" ? 1 : 2;
    tri.push(tl, tr, br, tl, br, bl);
    kind.push(k, k);
  }
  return buildNav({ vx, vy, tri: new Int32Array(tri), kind: new Uint8Array(kind) });
}

/** every point along the route is on the walking map */
function staysOn(nav: Nav, pts: number[]) {
  for (let i = 0; i + 3 < pts.length; i += 2)
    for (let u = 0; u <= 1; u += 0.05) {
      const x = pts[i] + (pts[i + 2] - pts[i]) * u, y = pts[i + 1] + (pts[i + 3] - pts[i + 1]) * u;
      expect(locate(nav, x, y), `${x.toFixed(2)},${y.toFixed(2)}`).toBeGreaterThanOrEqual(0);
    }
}

describe("findRoute", () => {
  it("walks straight when nothing is in the way", () => {
    const nav = gridNav(["......", "......", "......"]);
    const r = findRoute(nav, 0.5, 0.5, 5.5, 2.5)!;
    expect(r.pts).toEqual([0.5, 0.5, 5.5, 2.5]);
    expect(r.exact).toBe(true);
  });

  it("goes round a building by the shortest way, bending at its corners", () => {
    const nav = gridNav([".....", ".###.", ".###.", ".###.", "....."]);
    const r = findRoute(nav, 0.5, 2.5, 4.5, 2.5)!;
    staysOn(nav, r.pts);
    expect(routeLength(r.pts)).toBeCloseTo(2 * Math.hypot(0.5, 1.5) + 3, 6);
  });

  it("finds its way through a winding lane", () => {
    const nav = gridNav([
      "..#......",
      "..#.####.",
      "..#.#..#.",
      "....#..#.",
      "#####..#.",
      "......##.",
      ".........",
    ]);
    const r = findRoute(nav, 0.5, 0.5, 5.5, 2.5)!;
    staysOn(nav, r.pts);
    expect(r.exact).toBe(true);
    const end = r.pts.slice(-2);
    expect(end).toEqual([5.5, 2.5]);
  });

  it("goes to the nearest spot it can reach when the place is cut off", () => {
    const nav = gridNav(["....#...", "....#...", "....#..."]);
    const r = findRoute(nav, 0.5, 1.5, 6.5, 1.5)!;
    expect(r.exact).toBe(false);
    expect(r.pts.slice(-2)).toEqual([4, 1.5]);
  });

  it("stops beside a building when it's tapped", () => {
    const nav = gridNav([".....", ".###.", ".###.", ".###.", "....."]);
    const r = findRoute(nav, 0.5, 0.5, 2.5, 1.3)!;
    expect(r.exact).toBe(false);
    expect(r.pts.slice(-2)).toEqual([2.5, 1]);
  });

  it("keeps to the street unless cutting across is clearly shorter", () => {
    // a street round three sides of a field: round it by the street is 12% further than straight across when the
    // field is shallow, so they keep to the street, and 50% further when it is deep, so they cut across
    const field = (rows: number) => gridNav([".....................", ...Array(rows).fill(".ooooooooooooooooooo.")], 10);
    const shallow = findRoute(field(2), 5, 25, 205, 25)!;
    // round by the street (it may trim a corner across the field where that is cheaper)
    expect(routeLength(shallow.pts)).toBeGreaterThan(205);
    expect(Math.min(...shallow.pts.filter((_, i) => i % 2 === 1))).toBeCloseTo(10, 3);
    const deep = findRoute(field(6), 5, 65, 205, 65)!;
    expect(routeLength(deep.pts)).toBeCloseTo(200, 3);
  });

  it("wades only when it saves a long way round, and marks the stretch as slow", () => {
    const nav = gridNav(["..........", "wwwwwwwww.", ".........."]);
    const r = findRoute(nav, 0.5, 0.5, 0.5, 2.5)!;
    expect(r.slow.length).toBe(2);
    expect(r.slow[1] - r.slow[0]).toBeCloseTo(1, 0);
  });
});

describe("nearest", () => {
  it("finds the closest walkable point in the same area", () => {
    const nav = gridNav([".....", ".###.", ".....", "#####", "....."]);
    const s = nearest(nav, 2.5, 3.2, nav.comp[locate(nav, 0.5, 0.5)])!;
    expect([s.x, s.y]).toEqual([2.5, 3]);
  });
});

describe("decodeNav", () => {
  it("reads the packed file the map tool writes", () => {
    // two triangles of a square, packed the same way as tools/map/build_map.py
    const xs = [0, 2000, 2000, 0], ys = [0, 0, 2000, 2000], tris = [[0, 1, 2], [0, 2, 3]], kinds = [0, 1];
    const n = 12 + 8 * xs.length + 12 * tris.length + tris.length;
    const buf = new Uint8Array(n), dv = new DataView(buf.buffer);
    buf.set([78, 65, 86, 50]);
    dv.setUint32(4, xs.length, true);
    dv.setUint32(8, tris.length, true);
    let off = 12;
    const put = (vals: number[]) => {
      vals.forEach((v, i) => dv.setInt32(off + 4 * i, v, true));
      off += 4 * vals.length;
    };
    const diff = (a: number[]) => a.map((v, i) => v - (i ? a[i - 1] : 0));
    put(diff(xs));
    put(diff(ys));
    put(diff(tris.map((t) => t[0])));
    put(tris.map((t) => t[1] - t[0]));
    put(tris.map((t) => t[2] - t[0]));
    buf.set(kinds, off);
    const nav = decodeNav(buf);
    expect(nav.nt).toBe(2);
    expect(Array.from(nav.vx)).toEqual([0, 2, 2, 0]);
    expect(Array.from(nav.kind)).toEqual([0, 1]);
    expect(nav.nbr[0 * 3 + 2]).toBe(1);
    expect(locate(nav, 0.5, 1.5)).toBe(1);
  });
});
