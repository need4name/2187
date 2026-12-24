// What a nest looks like from outside (bible 7.7), laid over the map's own tiles: scuffed drag marks and trodden dirt
// leading to a dark doorway, whether or not your people have noticed; and once they know there are dead asleep in a
// building, its whole roof tinted grey-green, the way a camp is tinted its own colour.
// Pure: a tile's pixels in, the same pixels changed. Only ever looks at whole-map positions, so tiles still meet.
import marks from "../content/street/marks.json";
import scene from "../content/street/bromsgrove.json";
import type { GameMap, Piece } from "../map/mapData";
import { col, darker } from "../map/palette";
import { fillRings } from "../map/raster";
import type { Level } from "../map/render";
import { curve, eachPixel } from "./thread";

type Marks = typeof marks.hall;
type P = [number, number];
const GROUND = new Set(["dust:5", "dust:4", "sand:4", "sand:3", "sand:2"].map(col));
const A = 2; // the marks were placed at the street view's own pixels, two to a map unit

interface Spots {
  /** street-view pixels to darken, by how many steps, and the box they lie in */
  steps: Map<string, number>;
  box: [number, number, number, number];
}
const worked = new Map<string, Spots>();

/** Where feet have dragged to one door, night after night, at the street view's pixels. */
function spotsOf(id: string, m: Marks): Spots {
  const had = worked.get(id);
  if (had) return had;
  const [dx, dy] = [m.at[0] * A, m.at[1] * A], steps = new Map<string, number>();
  const one = new Set<string>(), two = new Set<string>(), key = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;
  m.trails.forEach((trail, n) => {
    const line = curve(trail.map(([x, y]) => [dx + x * A, dy + y * A] as P)), on: [number, number, number][] = [];
    eachPixel(line, (x, y, d) => on.push([x, y, d]));
    on.forEach(([x, y, d], q) => {
      const [x2, y2] = on[Math.min(q + 4, on.length - 1)], [x1, y1] = on[Math.max(q - 4, 0)], len = Math.max(1e-6, Math.hypot(x2 - x1, y2 - y1));
      const nx = -(y2 - y1) / len, ny = (x2 - x1) / len, near = Math.hypot(x - dx, y - dy);
      const put: P[] = [];
      if ((d + n * 5) % 15 < 13) put.push([x, y]); // one foot dragged
      if ((d + n * 3) % 6 < 2.5) put.push([x + nx * 2.6, y + ny * 2.6]); // the other put down
      if (near < 20) put.push([x + nx, y + ny], [x - nx, y - ny]);
      for (const [a, b] of put) {
        one.add(key(a, b));
        if (near < 44) two.add(key(a, b));
      }
    });
  });
  // right outside, everything is trodden to dirt, with a few clods kicked clear of it
  const fan = new Set<string>(), ring = new Float64Array(m.trodden.flatMap(([x, y]) => [dx + x * A, dy + y * A]));
  const bx = Math.round(dx) - 40, by = Math.round(dy) - 40;
  fillRings([ring], 1, bx, by, 80, 80, (row, a, b) => {
    for (let i = a; i < b; i++) fan.add(`${bx + i},${by + row}`);
  });
  for (const [x, y, w] of m.clods) for (let i = 0; i < w * A; i++) fan.add(key(dx + x * A + i, dy + y * A));
  for (const k of fan) steps.set(k, 1);
  for (const k of one) steps.set(k, (steps.get(k) ?? 0) + (two.has(k) ? 2 : 1));
  const box: Spots["box"] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const k of steps.keys()) {
    const [x, y] = k.split(",").map(Number);
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  const spots = { steps, box };
  worked.set(id, spots);
  return spots;
}

const inside = (rings: readonly Float64Array[], x: number, y: number) => {
  let c = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};

/** The building standing at a place. */
export function pieceAt(map: GameMap, x: number, y: number): Piece | null {
  for (const i of map.buckets.get(Math.floor(y / map.bucket) * map.bucketsX + Math.floor(x / map.bucket)) ?? []) {
    const p = map.pieces[i];
    if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && inside(p.rings, x, y)) return p;
  }
  return null;
}

const [ASH0, ASH2, ASH3] = [0, 2, 3].map((i) => channels(col(`ash:${i}`)));
function channels(px: number): [number, number, number] {
  return [(px & 255) / 255, ((px >>> 8) & 255) / 255, ((px >>> 16) & 255) / 255];
}
const tinted = new Map<number, number>(), further = new Map<number, number>();
/** A roof's colour half way to grey-green, keeping its light and dark; from far above nearly all the way, to be picked out. */
export function ashen(px: number, far = false): number {
  const known = far ? further : tinted, much = far ? 0.8 : 0.5;
  let out = known.get(px);
  if (out === undefined) {
    const c = channels(px), L = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    const mix = c.map((v, k) => {
      const dark = ASH0[k] * 0.8, r = L < 0.45 ? dark + (ASH2[k] - dark) * (L / 0.45) : ASH2[k] + (ASH3[k] * 1.12 - ASH2[k]) * Math.min(1, (L - 0.45) / 0.45);
      return Math.round(Math.min(1, v * (1 - much) + r * much) * 255);
    });
    out = ((255 << 24) | (mix[2] << 16) | (mix[1] << 8) | mix[0]) >>> 0;
    known.set(px, out);
  }
  return out;
}

/** Lay the nests' marks over a tile. `known` = the nests your people know about. Gives back the nests on this tile. */
export function markNests(px: Uint32Array, map: GameMap, lv: Level, tx: number, ty: number, size: number, known: readonly string[]): string[] {
  const ox = tx * size, oy = ty * size, f = lv.apu / A, here: string[] = [];
  for (const nest of scene.nests) {
    // the marks round a door are there to be found from the street
    const m = lv.n <= 2 && (nest as { marks?: "hall" }).marks ? marks[(nest as { marks: "hall" }).marks] : null;
    if (m) {
      const { steps, box } = spotsOf(nest.id, m);
      if (box[0] * f < ox + size && (box[2] + 1) * f > ox && box[1] * f < oy + size && (box[3] + 1) * f > oy) {
        // only on open ground: never on a roof or a wall, whatever colour it is
        const built = new Uint8Array(size * size), lift = Math.ceil(5 * lv.apu);
        for (const p of map.pieces) {
          if (p.x1 * lv.apu < ox || p.x0 * lv.apu > ox + size || (p.y1 + 6) * lv.apu < oy || p.y0 * lv.apu > oy + size) continue;
          const tall = Math.min(lift, Math.round(p.lift * lv.apu));
          fillRings(p.rings, lv.apu, ox, oy - tall, size, size + tall, (row, a, b) => {
            for (let d = 0; d <= tall; d++) if (row - tall + d >= 0 && row - tall + d < size) built.fill(1, (row - tall + d) * size + a, (row - tall + d) * size + b);
          });
        }
        for (const [k, n] of steps) {
          const [X, Y] = k.split(",").map(Number);
          for (let y = Math.max(oy, Y * f); y < Math.min(oy + size, (Y + 1) * f); y++)
            for (let x = Math.max(ox, X * f); x < Math.min(ox + size, (X + 1) * f); x++) {
              const t = (y - oy) * size + x - ox;
              if (built[t] || !GROUND.has(px[t])) continue;
              for (let q = 0; q < n; q++) px[t] = darker(px[t]);
            }
        }
      }
      // the door's gone: a dark hole in the wall, following its slope
      const d = m.doorway, cx = m.at[0], cy = m.at[1], e = 1 / A;
      for (let x = Math.max(ox, Math.round((cx - d.half) * lv.apu)); x < Math.min(ox + size, Math.round((cx + d.half) * lv.apu)); x++) {
        const u = x / lv.apu - cx, side = u < -d.half + e || u >= d.half - e;
        const y0 = Math.round((cy + d.top[0] + d.top[1] * u + (side ? e : 0)) * lv.apu), y1 = Math.round((cy + d.bottom[0] + d.bottom[1] * u) * lv.apu);
        for (let y = Math.max(oy, y0); y < Math.min(oy + size, y1); y++) px[(y - oy) * size + x - ox] = side ? col("ink:1") : col("ink:0");
      }
    }
    const p = pieceAt(map, nest.inside[0], nest.inside[1]);
    if (!p || p.x1 * lv.apu < ox || p.x0 * lv.apu > ox + size || p.y1 * lv.apu < oy || p.y0 * lv.apu > oy + size) continue;
    here.push(nest.id);
    if (known.includes(nest.id))
      fillRings(p.rings, lv.apu, ox, oy, size, size, (row, a, b) => {
        for (let i = row * size + a; i < row * size + b; i++) px[i] = ashen(px[i], lv.far);
      });
  }
  return here;
}

/** From far above, what nobody's been near for a long time is nearly dark, all but the places the dead are known to sleep. */
const NESTS = new Set(["brick:1", "brick:2", "brick:3", "brick:4", "dust:0", "dust:1", "dust:2", "dust:3", "dust:4", "dust:5", "sand:4"].map((c) => ashen(col(c), true)));
export function longAgo(px: number): number {
  let out = dark.get(px);
  if (out === undefined) {
    const c = [px & 255, (px >>> 8) & 255, (px >>> 16) & 255], L = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    const [r, g, b] = NESTS.has(px) ? c.map((v) => Math.round(v * 0.72)) : [1, 0.985, 0.97].map((k) => Math.round(L * 0.4 * k));
    dark.set(px, (out = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0));
  }
  return out;
}
const dark = new Map<number, number>();

/** What a place looks like once your people have moved on: its light and dark, most of its colour gone. */
export function remembered(px: number): number {
  let out = faded.get(px);
  if (out === undefined) {
    const c = [px & 255, (px >>> 8) & 255, (px >>> 16) & 255], L = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    const [r, g, b] = c.map((v) => Math.round((L + (v - L) * 0.4) * 0.62));
    out = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    faded.set(px, out);
  }
  return out;
}
const faded = new Map<number, number>();
