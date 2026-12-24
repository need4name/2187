// The dead on the town's streets by day (bible 7.7), everywhere but the part placed by hand. A few wander, some alone and
// some together, with room between them. More sleep on their feet in the shade: close along a wall that faces away from
// the light, shoulder to shoulder, so the sunny side of a street is the safer one. All from the seed, so it's the same
// town every time.
import { fork } from "../lineage/rng";
import { Kind, locate, straightWay, type Nav } from "../walk/nav";
import { R } from "./rules";
import type { Dead } from "./street";

export type Placed = Pick<Dead, "x" | "y" | "walks" | "rags" | "hair" | "left"> & { asleep: boolean };

/** The light falls from the top left everywhere on the map, so a wall's shade lies this way from it. */
const SHADE = [0.447, 0.894], ENOUGH = 0.35;
/** The backs of houses have fewer than the streets do. */
const AT_THE_BACK = 0.6;
const EDGE = 4; // map units from the edge of the map where nobody stands

const central = (x: number, y: number) => R.byDay.centres.some((o) => Math.hypot(x - o.x, y - o.y) < o.across / 2);
const mean = (l: number[]) => l.reduce((p, q) => p + q, 0) / l.length;

/** `area` = the walkable area your people can get about in; `keepOff` = where none are put. */
export function scatter(nav: Nav, seed: number, area: number, keepOff: (x: number, y: number) => boolean): Placed[] {
  const { tri, vx, vy, kind, comp, nbr } = nav, { wandering: w, asleep: z } = R.byDay, out: Placed[] = [];
  const rng = fork(seed, "wanderers"), shady = fork(seed, "asleep");
  const most = (list: ArrayLike<number>) => { // too many to hand to Math.max all at once
    let m = -Infinity;
    for (let i = 0; i < list.length; i++) if (list[i] > m) m = list[i];
    return m;
  };
  const right = most(vx) - EDGE, bottom = most(vy) - EDGE;

  for (let t = 0; t < nav.nt; t++) {
    if (kind[t] !== Kind.Street || comp[t] !== area) continue;
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
    const size = Math.abs((vx[b] - vx[a]) * (vy[c] - vy[a]) - (vy[b] - vy[a]) * (vx[c] - vx[a])) / 2;
    const many = central((vx[a] + vx[b] + vx[c]) / 3, (vy[a] + vy[b] + vy[c]) / 3) ? w.centre : w.out;
    const n = Math.floor((size * many) / mean(w.together) + rng.next());
    for (let k = 0; k < n; k++) {
      let u = rng.next(), v = rng.next();
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const x = vx[a] + (vx[b] - vx[a]) * u + (vx[c] - vx[a]) * v, y = vy[a] + (vy[b] - vy[a]) * u + (vy[c] - vy[a]) * v;
      const together = rng.pick(w.together), turn = rng.next();
      for (let i = 0; i < together; i++) {
        // the first where it falls, the rest round it, each its own way off
        const far = i === 0 ? 0 : w.within * (0.55 + rng.next() * 0.45), at = (turn + i / Math.max(1, together - 1) + rng.next() * 0.12) * 2 * Math.PI;
        const px = x + Math.cos(at) * far, py = y + Math.sin(at) * far;
        const looks = { walks: rng.int(0, 2), rags: rng.int(0, 4), hair: rng.int(0, 4), left: rng.chance(0.5) };
        if (!keepOff(px, py) && (i === 0 || straightWay(nav, x, y, px, py))) out.push({ x: px, y: py, asleep: false, ...looks });
      }
    }
  }

  for (let s = 0; s < nav.nt * 3; s++) {
    const t = (s / 3) | 0;
    if (nbr[s] >= 0 || comp[t] !== area) continue;
    // a wall: walkable ground lies on its left hand going from a to b
    const a = tri[s], b = tri[t * 3 + ((s % 3) + 1) % 3], ex = vx[b] - vx[a], ey = vy[b] - vy[a], long = Math.hypot(ex, ey);
    if (long < 0.5) continue;
    const nx = -ey / long, ny = ex / long, mx = (vx[a] + vx[b]) / 2, my = (vy[a] + vy[b]) / 2;
    if (nx * SHADE[0] + ny * SHADE[1] < ENOUGH || mx < EDGE || my < EDGE || mx > right || my > bottom) continue;
    const many = (central(mx, my) ? z.centre : z.out) * (kind[t] === Kind.Street ? 1 : AT_THE_BACK);
    const n = Math.floor((long * many) / mean(z.together) + shady.next());
    for (let k = 0; k < n; k++) {
      let along = shady.next() * long;
      const together = shady.pick(z.together), way = shady.chance(0.5) ? 1 : -1;
      for (let i = 0; i < together; i++, along += way * (z.apart[0] + shady.next() * (z.apart[1] - z.apart[0]))) {
        const off = z.offTheWall[0] + shady.next() * (z.offTheWall[1] - z.offTheWall[0]);
        const x = vx[a] + (ex / long) * along + nx * off, y = vy[a] + (ey / long) * along + ny * off;
        const looks = { walks: 0, rags: shady.int(0, 4), hair: 0, left: shady.chance(0.5) };
        if (locate(nav, x, y) < 0) break; // round the corner is another wall's shade, or none
        if (!keepOff(x, y)) out.push({ x, y, asleep: true, ...looks });
      }
    }
  }
  return out;
}
