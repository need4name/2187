// The town from high above (bible 9.7, levels 4 and 5; art/map/zoom_levels.png): buildings that touch are one block with
// one wall colour along the bottom, every roof is one even colour unless it's wide enough to show both its slopes, and
// shadows are one palette step darker. Whole-map pixel positions only, so tiles meet without a seam.
import { col, darker, shift } from "./palette";
import { fillMask, fillRings } from "./raster";
import type { GameMap, Piece } from "./mapData";
import type { Wears } from "./dress";
import { candidates, dressGround, drawGround, WALL_CAP, type Level } from "./render";

const WIDE = 20; // map units across before a pitched roof shows two slopes
const ROOF = { 1: { dark: col("brick:2"), lit: col("brick:4"), even: col("brick:3") }, 2: { dark: col("dust:1"), lit: col("dust:3"), even: col("dust:3") } } as const;

/** Which block each piece belongs to, by the wall colour of the furthest one in it: pieces that share a corner touch. */
function wallsOf(map: GameMap): number[] {
  const had = worked.get(map);
  if (had) return had;
  const of = map.pieces.map((_, i) => i), first = new Map<number, number>();
  const root = (i: number): number => (of[i] === i ? i : (of[i] = root(of[i])));
  for (const p of map.pieces)
    for (const r of p.rings)
      for (let i = 0; i < r.length; i += 2) {
        const key = Math.round(r[i] * 2) * 65536 + Math.round(r[i + 1] * 2), had = first.get(key);
        if (had === undefined) first.set(key, p.index);
        else {
          const a = root(had), b = root(p.index);
          of[Math.max(a, b)] = Math.min(a, b);
        }
      }
  const walls = map.pieces.map((_, i) => shift(map.pieces[root(i)].wall, -1));
  worked.set(map, walls);
  return walls;
}
const worked = new WeakMap<GameMap, number[]>();

/** How far it is across a pitched roof, from eaves to eaves. */
function across(p: Piece): number {
  let a = Infinity, b = -Infinity;
  const r = p.rings[0];
  for (let i = 0; i < r.length; i += 2) {
    const d = r[i] * p.normal[0] + r[i + 1] * p.normal[1];
    a = Math.min(a, d);
    b = Math.max(b, d);
  }
  return b - a;
}

let scratch = new Uint8Array(1 << 14);

export function renderFar(map: GameMap, lv: Level, tx: number, ty: number, S: number, wears: Wears): Uint32Array {
  const { apu } = lv, one = 1 / apu, ox = tx * S, oy = ty * S;
  const out = drawGround(map, lv, ox, oy, S, S, false, wears), white = wears.roof, pieces = candidates(map, lv, ox, oy, S, 4 * one), walls = wallsOf(map);
  const top = new Uint32Array(S * S), shadow = new Uint8Array(S * S);
  for (const p of pieces) fillRings(p.rings, apu, ox, oy, S, S, (row, a, b) => shadow.fill(1, row * S + a, row * S + b), Math.max(one, p.lift * 0.5), p.lift + one);

  for (const p of pieces) {
    const tall = Math.max(1, Math.round(Math.min(p.lift, WALL_CAP) * apu));
    const x0 = Math.max(ox, Math.floor(p.x0 * apu) - 1), x1 = Math.min(ox + S, Math.ceil(p.x1 * apu) + 1), y0 = Math.max(oy - tall, Math.floor(p.y0 * apu) - 1), y1 = Math.min(oy + S, Math.ceil(p.y1 * apu) + 1);
    if (x1 <= x0 || y1 <= y0) continue;
    const w = x1 - x0, h = y1 - y0;
    if (scratch.length < w * h) scratch = new Uint8Array(w * h * 2);
    scratch.fill(0, 0, w * h);
    fillMask(p.rings, apu, x0, y0, w, h, scratch);
    const roof = white ? white.far : p.roof === 0 ? col(`dust:${Math.min(3, Math.max(1, p.flat))}`) : null, both = p.roof !== 0 && across(p) >= WIDE, R = p.roof === 0 ? null : ROOF[p.roof];
    for (let x = 0; x < w; x++) {
      let last = -1e9;
      for (let y = 0; y < h + tall; y++) {
        const Y = y0 + y - oy, t = Y * S + x0 + x - ox, in_ = y < h && scratch[y * w + x] === 1;
        if (in_) last = y;
        if (Y < 0 || Y >= S) continue;
        if (in_) top[t] = roof ?? (!both ? R!.even : ((x0 + x + 0.5) / apu - p.centre[0]) * p.normal[0] + ((y0 + y + 0.5) / apu - p.centre[1]) * p.normal[1] > 0 ? R!.lit : R!.dark);
        else if (y - last <= tall) top[t] = walls[p.index];
      }
    }
  }
  dressGround(out, wears);
  for (let i = 0; i < S * S; i++) out[i] = top[i] ? wears.top(top[i]) : shadow[i] ? darker(out[i]) : out[i];
  return out;
}
