// Things to do about the dead besides going round them (bible 8.2): put down one that's asleep on its feet in the way,
// throw something so that the ones awake go and look at it, stand still and be ready for one that's wandering right at
// them, or get one that's by itself to come over. Only offered when no way of going on is any good.
// Pure, like the rest of the street.
import { findRoute, locate, straightWay, type Nav } from "../walk/nav";
import { atHome } from "./home";
import { nearestOn } from "./lines";
import { lengthOf } from "./lines";
import { chased, lineAhead, near, whoHears } from "./plan";
import { R } from "./rules";
import { ears, hearsAt, listens, type Dead, type Going, type Street } from "./street";

export type Trick =
  /** creep up to this one, and see to it before it wakes */
  | { is: "put"; id: number }
  /** throw something over there: these will go and see what it was */
  | { is: "throw"; at: [number, number]; ids: number[] }
  /** stand very still, and see to this one when it gets to them */
  | { is: "let"; id: number }
  /** click their tongue: just this one comes to see, and somebody's ready for it */
  | { is: "call"; id: number }
  /** another way altogether: so much longer, and mostly down this street */
  | { is: "round"; way: number[]; more: number; by: string | null };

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

/** Would a small noise, only just loud enough, bring this one over and nobody else? */
export function comesAlone(s: Street, nav: Nav, d: Dead): boolean {
  const lead = s.people[0], loud = far(d.x, d.y, lead.x, lead.y) + 1;
  if (loud > R.tricks.calls || listens(d) || d.kind === "hunts") return false;
  if (s.dead.some((o) => o.id !== d.id && !o.inside && o.mood !== "down" && far(o.x, o.y, lead.x, lead.y) <= hearsAt(o, loud))) return false;
  const way = findRoute(nav.theirs ?? nav, d.x, d.y, lead.x, lead.y)?.pts;
  return !!way && lengthOf(way) <= loud * 1.6;
}
/** It heard that. It comes to see. */
export const beckon = (s: Street, id: number): Street => ({
  ...s, dead: s.dead.map((d) => (d.id === id ? { ...d, mood: "drawn" as const, heard: [s.people[0].x, s.people[0].y] as [number, number], goal: null, path: [], aim: null, quiet: 0, wait: R.startles, left: s.people[0].x < d.x } : d)),
});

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
  const off = (d: Dead) => Math.min(...s.people.map((p) => far(p.x, p.y, d.x, d.y))), nearest = move.sort((a, b) => off(a) - off(b));
  if (nearest.length && off(nearest[0]) <= R.tooClose) return { is: "let", id: nearest[0].id };
  // and if it's by itself it can be got to come over
  const lone = nearest.find((d) => comesAlone(s, nav, d));
  return lone ? { is: "call", id: lone.id } : null;
}
