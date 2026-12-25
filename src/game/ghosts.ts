// What only somebody with a chip in can see (bible 12.8). The network drew over everything, and nobody's rubbed it out:
// a name over the head of each of the dead, and arrows on the road, all still pointing the same way.
import ghosts from "../content/world/ghosts.json";
import names from "../content/world/names.json";
import { hashSeed } from "../lineage/rng";
import { FELL } from "../world/calendar";
import { GROUNDS } from "../world/content";
import { alongStreets } from "../world/streets";
import type { World } from "../world/types";

export interface Ghost {
  id: number;
  name: string;
  says: string;
}
const NAMES = [...names.F, ...names.M], NEAR = 72, STEPS = 3400, SHOWN = 6, REST = 3;
export const seesGhosts = (w: World, id: string): boolean => !!w.people[id] && (w.people[id].chip || (id === w.leader && w.chipped));

export function ghostOf(id: number, days: number): Ghost {
  const h = hashSeed(id, "ghost"), n = Math.round((days - FELL) * (STEPS + (h % 2600))), says = ghosts.says[(h >>> 9) % ghosts.says.length];
  return { id, name: NAMES[h % NAMES.length], says: says.replace("{n}", n.toLocaleString("en-GB")) };
}
/** One name at a time, over whoever's nearest that hasn't had a turn. It hangs there a few seconds, and goes. */
export class Names {
  on: number | null = null;
  private left = 0;
  private had: number[] = [];
  step(seconds: number, dead: readonly { id: number; x: number; y: number; mood?: string }[], eye: { x: number; y: number } | null) {
    this.left -= seconds;
    if (!eye || (this.on !== null && !dead.some((d) => d.id === this.on))) this.on = null;
    if (this.left > 0 || !eye) return;
    if (this.on !== null) {
      this.on = null;
      this.left = REST;
      return;
    }
    let far = NEAR;
    for (const d of dead) {
      const f = Math.hypot(d.x - eye.x, d.y - eye.y);
      if (f < far && d.mood !== "after" && !this.had.includes(d.id)) [far, this.on] = [f, d.id];
    }
    if (this.on === null) return;
    this.left = SHOWN;
    this.had = [...this.had.slice(-40), this.on];
  }
}

export interface Arrow {
  x: number;
  y: number;
  /** which way it points, as it lies on the road */
  dx: number;
  dy: number;
}
const LAID = alongStreets(104).filter((s) => hashSeed(Math.round(s.x) * 7919 + Math.round(s.y), "arrow") % 100 < 46);
/** The arrows on the road round about. They all point at the station: that's where everybody was told to go. */
export function arrowsNear(w: World, x: number, y: number, r: number): Arrow[] {
  const out: Arrow[] = [], { phase } = w.below;
  for (const s of LAID) {
    if (Math.abs(s.x - x) > r || Math.abs(s.y - y) > r || Math.hypot(s.x - x, s.y - y) > r) continue;
    const h = hashSeed(Math.round(s.x) * 31 + Math.round(s.y), "goes") % 100, to = phase >= 4 || (phase >= 2 && h < 26) ? w.home.gate : GROUNDS.station.gate, k = s.dx * (to[0] - s.x) + s.dy * (to[1] - s.y) < 0 ? -1 : 1;
    out.push({ x: s.x, y: s.y, dx: s.dx * k, dy: s.dy * k });
  }
  return out;
}
