// The walking map with everybody's walls in it. Other camps' walls never move, so they're cut once; yours is cut again
// each time it does, which takes about a third of a second. The dead get the same ground with every gate shut.
import { along as strip, cut, parts, shutOut, within, type Outline } from "../walk/cut";
import { buildNav, findRoute, locate, nearest, readGround, straightWay, type Ground, type Nav } from "../walk/nav";
import { R } from "../street/rules";
import type { P } from "../world/types";

export interface Walled {
  ring: readonly P[];
  gate: P;
}
const HALF = 9, DEEP = 7; // the gateway, and how far down the map the wall is drawn

const lines = (c: Walled) => {
  const l = parts(c.ring, c.gate, HALF);
  return { wall: strip(l.wall, DEEP, R.clear), gate: strip(l.gate, DEEP, 0) };
};
/** Which of the triangles lie in a gateway. */
function gateways(g: Ground, gates: readonly Outline[]): number[] {
  const out: number[] = [], boxes = gates.map((o) => ({ o, x0: Math.min(...o.map((p) => p[0])), x1: Math.max(...o.map((p) => p[0])), y0: Math.min(...o.map((p) => p[1])), y1: Math.max(...o.map((p) => p[1])) }));
  for (let t = 0; t < g.kind.length; t++) {
    const a = g.tri[t * 3], b = g.tri[t * 3 + 1], c = g.tri[t * 3 + 2], x = (g.vx[a] + g.vx[b] + g.vx[c]) / 3, y = (g.vy[a] + g.vy[b] + g.vy[c]) / 3;
    if (boxes.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && within(q.o, x, y))) out.push(t);
  }
  return out;
}

export class Town {
  private base: Ground;
  private gates: Outline[] = [];
  /** the way your people walk, and the way the dead do */
  nav!: Nav;
  theirs!: Nav;
  /** bare ground, before anybody built anything on it */
  readonly bare: Nav;

  constructor(bytes: Uint8Array, others: readonly Walled[]) {
    const raw = readGround(bytes);
    this.bare = buildNav(raw);
    this.base = raw;
    for (const c of others) {
      const l = lines(c);
      this.base = cut(this.base, l.wall, l.gate).ground;
      this.gates.push(...l.gate);
    }
  }
  /** Put your own wall up, where it is now. */
  raise(home: Walled) {
    const l = lines(home), g = cut(this.base, l.wall, l.gate).ground;
    this.nav = buildNav(g);
    this.theirs = shutOut(this.nav, gateways(g, [...this.gates, ...l.gate]));
  }
  open = (x: number, y: number) => locate(this.bare, x, y) >= 0;
  straight = (x: number, y: number, tx: number, ty: number) => straightWay(this.nav, x, y, tx, ty);
  /** The way from one place to another, as the crow flies if there's no way on foot. */
  way(from: P, to: P): number[] {
    return findRoute(this.nav, from[0], from[1], to[0], to[1])?.pts ?? [...from, ...to];
  }
  areaAt(x: number, y: number): number {
    return this.nav.comp[nearest(this.nav, x, y)!.t];
  }
}
