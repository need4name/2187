// Things to do about the dead besides going round them (bible 8.2): put down one that's asleep on its feet in the way,
// throw something so that the ones awake go and look at it, or stand still and be ready for one that's wandering right
// at them. Only offered when no way of going on is any good.
// Pure, like the rest of the street.
import { locate, straightWay, type Nav } from "../walk/nav";
import { atHome } from "./home";
import { nearestOn } from "./lines";
import { chased, lineAhead, near, whoHears } from "./plan";
import { R } from "./rules";
import { ears, listens, type Dead, type Going, type Street } from "./street";

export type Trick =
  /** creep up to this one, and see to it before it wakes */
  | { is: "put"; id: number }
  /** throw something over there: these will go and see what it was */
  | { is: "throw"; at: [number, number]; ids: number[] }
  /** stand very still, and see to this one when it gets to them */
  | { is: "let"; id: number };

const far = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Everything that would go and look, if something landed there. One that listens doesn't go itself, but the rest hear of it. */
export function drawnTo(s: Street, x: number, y: number): Dead[] {
  const hear = s.dead.filter((d) => !d.inside && (d.mood === "wandering" || d.mood === "asleep" || d.mood === "drawn") && far(d.x, d.y, x, y) <= R.tricks.clatter * (listens(d) ? 1 : ears(d))), tells = hear.filter(listens);
  const go = new Set(hear.filter((d) => !listens(d)));
  for (const e of tells) for (const d of s.dead) if (!d.inside && d.mood === "wandering" && !listens(d) && far(d.x, d.y, e.x, e.y) <= R.kinds.ear.tells) go.add(d);
  return [...go];
}
/** It lands. They turn round, and go to see. */
export function clatter(s: Street, x: number, y: number): Street {
  const go = new Set(drawnTo(s, x, y).map((d) => d.id));
  return {
    ...s, dead: s.dead.map((d) => {
      if (!go.has(d.id)) return d;
      // they don't all stand on the one spot
      const a = d.id * 2.4, r = 1 + (d.id % 4);
      return { ...d, mood: "drawn" as const, heard: [x + Math.cos(a) * r, y + Math.sin(a) * r] as [number, number], goal: null, path: [], aim: null, quiet: 0, wait: d.mood === "asleep" ? R.wakes : R.startles, left: x < d.x };
    }),
  };
}

/** Somewhere to throw it: clear of the way they mean to take, where whoever's in the way will hear it land, and won't come
 *  past your people to get to it. */
function somewhere(s: Street, nav: Nav, line: number[], who: Dead[]): [number, number] | null {
  const lead = s.people[0], [least, most] = R.tricks.lands, theirs = nav.theirs ?? nav;
  let best: [number, number] | null = null, score = 0;
  for (const r of [least, (least + most) / 2, most])
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * 2 * Math.PI, x = lead.x + Math.cos(a) * r, y = lead.y + Math.sin(a) * r;
      if (locate(nav, x, y) < 0 || atHome(s.home, x, y) || !straightWay(nav, lead.x, lead.y, x, y)) continue;
      const off = nearestOn(line, x, y).d;
      if (off < R.tricks.clear) continue;
      const wide = (d: Dead) => s.people.every((p) => nearestOn([d.x, d.y, x, y], p.x, p.y).d >= Math.min(R.tooClose, far(d.x, d.y, p.x, p.y) - 1));
      const go = who.filter((d) => far(d.x, d.y, x, y) <= R.tricks.clatter && wide(d) && straightWay(theirs, d.x, d.y, x, y));
      const good = go.length * 100 + Math.min(off, 40);
      if (go.length && good > score) [best, score] = [[x, y], good];
    }
  return best;
}

/** What could be done about whoever would hear them creep past, if anything could. */
export function trickFor(s: Street, nav: Nav, going: Going): Trick | null {
  if (chased(s) || !s.people.length) return null;
  const line = lineAhead(s, going), by = new Set(whoHears(s, line, "creep").dead), l = near(s).filter((d) => by.has(d.id));
  if (!l.length) return null;
  const first = l.reduce((a, b) => (nearestOn(line, b.x, b.y).at < nearestOn(line, a.x, a.y).at ? b : a));
  if (first.mood === "asleep") return { is: "put", id: first.id };
  const move = l.filter((d) => d.mood === "wandering" && !listens(d)), at = move.length ? somewhere(s, nav, line, move) : null;
  if (at) return { is: "throw", at, ids: drawnTo(s, ...at).map((d) => d.id) };
  // nowhere to throw anything. If it's nearly on them anyway, somebody can be ready for it
  const off = (d: Dead) => Math.min(...s.people.map((p) => far(p.x, p.y, d.x, d.y))), it = move.filter((d) => off(d) <= R.tooClose).sort((a, b) => off(a) - off(b))[0];
  return it ? { is: "let", id: it.id } : null;
}
