// Where things go in a yard. Whatever's there already stays put; anything new takes the nearest clear ground to where it
// belongs: tents by the fire, graves well away from the gate. Pure, and the same every time for the same camp.
import { apart, inside, onRing } from "../world/land";
import type { P } from "../world/types";
import type { Thing } from "./look";
import { SIZE } from "./things";

export interface Ground {
  ring: readonly P[];
  gate: P;
  middle: P;
  fire: P;
  /** is this bare ground, with no building on it? */
  open(x: number, y: number): boolean;
}
export interface Want {
  what: Thing["what"];
  /** the place it would go if there's room, or what it wants to be near */
  at?: P;
  by?: P;
  /** or to be far from */
  off?: P;
}
const STEP = 4;

const overlaps = (a: Thing, b: Thing, room: number) => {
  const [aw, ah] = SIZE[a.what], [bw, bh] = SIZE[b.what];
  return a.x < b.x + bw + room && b.x < a.x + aw + room && a.y < b.y + bh + room && b.y < a.y + ah + room;
};
/** How far off the straight way from the gate to the fire somewhere is: that's kept clear to walk down. */
const offTheWay = (g: Ground, x: number, y: number) => {
  const [ax, ay] = g.gate, ex = g.fire[0] - ax, ey = g.fire[1] - ay, u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(x - ax - ex * u, y - ay - ey * u);
};
function fits(g: Ground, t: Thing, there: readonly Thing[], room: number): boolean {
  const [w, h] = SIZE[t.what];
  if (there.some((o) => overlaps(t, o, room))) return false;
  if (g.fire[0] > t.x - 9 && g.fire[0] < t.x + w + 9 && g.fire[1] > t.y - 9 && g.fire[1] < t.y + h + 9) return false;
  for (let y = -2; y <= h + 2; y += (h + 4) / Math.ceil((h + 4) / 5))
    for (let x = -2; x <= w + 2; x += (w + 4) / Math.ceil((w + 4) / 5)) {
      const X = t.x + x, Y = t.y + y;
      if (!inside(g.ring, X, Y) || !g.open(X, Y)) return false;
      const near = onRing(g.ring, X, Y);
      if (apart(near, [X, Y]) < (Y < near[1] ? 6 : 11) || offTheWay(g, X, Y) < 6) return false;
    }
  return true;
}
/** Put one more thing in the yard, or give back null when there's nowhere left for it. */
export function placed(g: Ground, want: Want, there: readonly Thing[]): Thing | null {
  const first: Thing = { what: want.what, x: want.at?.[0] ?? 0, y: want.at?.[1] ?? 0, n: 1 }, [w, h] = SIZE[want.what];
  if (want.at && fits(g, first, there, 1)) return first;
  const xs = g.ring.map((p) => p[0]), ys = g.ring.map((p) => p[1]), by = want.by ?? want.at ?? g.fire, tries: [number, Thing][] = [];
  for (let y = Math.min(...ys); y < Math.max(...ys); y += STEP)
    for (let x = Math.min(...xs); x < Math.max(...xs); x += STEP) {
      const c: P = [x + w / 2, y + h / 2];
      if (inside(g.ring, ...c)) tries.push([want.off ? -apart(c, want.off) : apart(c, by), { ...first, x: Math.round(x), y: Math.round(y) }]);
    }
  tries.sort((a, b) => a[0] - b[0]);
  for (const room of [4, 1]) for (const [, t] of tries) if (fits(g, t, there, room)) return t;
  return null;
}
