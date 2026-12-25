// A door that's been had off its hinges, and what feet have done to the ground outside it (bible 7.7 and 14.1): sand
// scraped back where people have been in; and where the dead come and go, drag marks and trodden dirt, whether or not
// anybody has noticed. Pure: a tile's pixels in, the same ones changed.
import type { GameMap } from "../map/mapData";
import { col, darker } from "../map/palette";
import { fillRings } from "../map/raster";
import type { Level } from "../map/render";
import type { Scenery } from "./look";
import { curve, eachPixel } from "../street/thread";

type Door = Scenery["doors"][number];
type P = [number, number];
const GROUND = new Set(["dust:5", "dust:4", "dust:3", "dust:2", "sand:4", "sand:3", "sand:2", "sand:1"].map(col)), A = 2;
const worked = new Map<string, Map<string, number>>();

/** Pixels to darken round a door, at the street view's two to a unit, and by how many steps. */
function trodden(d: Door): Map<string, number> {
  const id = `${d.x},${d.y},${d.dead}`, had = worked.get(id);
  if (had) return had;
  const steps = new Map<string, number>(), add = (x: number, y: number, n: number) => steps.set(`${Math.round(x)},${Math.round(y)}`, Math.min(3, (steps.get(`${Math.round(x)},${Math.round(y)}`) ?? 0) + n));
  const [dx, dy] = [d.x * A, d.y * A], [ox, oy] = d.out, [sx, sy] = [-oy, ox], turn = (d.x * 13 + d.y * 7) % 2 ? 1 : -1, wide = d.dead ? 16 : 9, deep = d.dead ? 18 : 8;
  const seen = new Set<string>();
  for (let j = 0; j <= deep; j += 0.5)
    for (let i = -wide; i <= wide; i += 0.5) {
      const edge = (i / wide) ** 2 + (j / deep) ** 2, x = Math.round(dx + ox * j + sx * i), y = Math.round(dy + oy * j + sy * i), k = `${x},${y}`;
      // ragged at the rim, by whole clods, never speckled
      if (edge > 1 || (edge > 0.72 && ((Math.floor(x / 3) * 5 + Math.floor(y / 2) * 3) % 7) < 3) || seen.has(k)) continue;
      seen.add(k);
      add(x, y, 1);
    }
  if (d.dead)
    [[26, 8, 60, 34], [30, -10, 70, -46], [22, 2, 74, -6]].forEach(([a, b, c, e], n) => {
      const line = curve([[dx, dy], [dx + ox * a + sx * b * turn, dy + oy * a + sy * b * turn], [dx + ox * c + sx * e * turn, dy + oy * c + sy * e * turn]] as P[]), on: P[] = [];
      eachPixel(line, (x, y) => on.push([x, y]));
      on.forEach(([x, y], q) => {
        const [x2, y2] = on[Math.min(q + 4, on.length - 1)], [x1, y1] = on[Math.max(q - 4, 0)], long = Math.max(1e-6, Math.hypot(x2 - x1, y2 - y1));
        if ((q + n * 5) % 15 < 13) add(x, y, 1); // one foot dragged
        if ((q + n * 3) % 6 < 3) add(x - ((y2 - y1) / long) * 2.6, y + ((x2 - x1) / long) * 2.6, 1); // the other put down
      });
    });
  worked.set(id, steps);
  return steps;
}

export function markDoors(px: Uint32Array, map: GameMap, lv: Level, tx: number, ty: number, size: number, doors: readonly Door[]) {
  if (lv.n > 3 || !doors.length) return;
  const ox = tx * size, oy = ty * size, f = lv.apu / A, built = new Uint8Array(size * size);
  for (const p of map.pieces) {
    if (p.x1 * lv.apu < ox || p.x0 * lv.apu > ox + size || (p.y1 + 6) * lv.apu < oy || p.y0 * lv.apu > oy + size) continue;
    const tall = Math.max(1, Math.round(Math.min(p.lift, 5) * lv.apu));
    fillRings(p.rings, lv.apu, ox, oy - tall, size, size + tall, (row, a, b) => {
      for (let d = 0; d <= tall; d++) if (row - tall + d >= 0 && row - tall + d < size) built.fill(1, (row - tall + d) * size + a, (row - tall + d) * size + b);
    });
  }
  for (const d of doors) {
    const done = new Set<number>();
    for (const [k, n] of trodden(d)) {
      const [X, Y] = k.split(",").map(Number);
      for (let y = Math.max(oy, Math.floor(Y * f)); y < Math.min(oy + size, Math.max(Math.floor(Y * f) + 1, (Y + 1) * f)); y++)
        for (let x = Math.max(ox, Math.floor(X * f)); x < Math.min(ox + size, Math.max(Math.floor(X * f) + 1, (X + 1) * f)); x++) {
          const t = (y - oy) * size + x - ox;
          if (done.has(t) || built[t] || !GROUND.has(px[t])) continue;
          done.add(t);
          for (let q = 0; q < n; q++) px[t] = darker(px[t]);
        }
    }
    // the way in, on a wall that faces down the map: a dark hole, following the wall's slope
    if (d.out[1] < 0.25) continue;
    const slope = -d.out[0] / d.out[1], half = 2.2, tall = 4;
    for (let x = Math.round((d.x - half) * lv.apu); x <= Math.round((d.x + half) * lv.apu); x++)
      for (let k = -Math.round(tall * lv.apu); k <= 0; k++) {
        const y = Math.round((d.y + slope * (x / lv.apu - d.x)) * lv.apu) + k;
        if (x < ox || y < oy || x >= ox + size || y >= oy + size) continue;
        const t = (y - oy) * size + x - ox, side = x === Math.round((d.x - half) * lv.apu) || x === Math.round((d.x + half) * lv.apu);
        if (built[t]) px[t] = col(side && lv.apu > 1 ? "ink:1" : "ink:0");
      }
  }
}
