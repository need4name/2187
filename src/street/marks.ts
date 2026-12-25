// How a place looks besides how it's drawn (bible 7.7, 14.1): grey-green over a roof your people know has dead asleep under
// it, the way a camp is tinted its own colour; faded where they were a while ago; and nearly dark where nobody's been.
import type { GameMap, Piece } from "../map/mapData";
import { col } from "../map/palette";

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
