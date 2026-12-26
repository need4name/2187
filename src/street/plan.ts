// What will come of going on at each pace, worked out before anyone chooses (bible 8.2). While nobody has noticed them
// it's a matter of who stands within earshot of the way ahead, just as the dashed lines on the ground show it. Once
// they're being chased it's played out quietly beforehand, by the same rules the street runs on, to see how it ends.
import type { Nav } from "../walk/nav";
import { restOf } from "../walk/walker";
import { atHome, fromTheWall, outside } from "./home";
import { extend, nearestOn } from "./lines";
import { PACES, R, type Pace } from "./rules";
import { hearsAt, listens, step, whereabouts, type Dead, type Going, type Street } from "./street";
import { hearing } from "./words";

export interface Tag {
  pace: Pace;
  says: string;
  bad: boolean;
}


/** The whole line they'll walk: from the last of them, through the others, then the way ahead. */
export function lineAhead(s: Street, going: Going | null): number[] {
  const last = s.people[s.people.length - 1];
  let line = [last.x, last.y];
  for (let i = s.people.length - 1; i > 0; i--) for (let k = 0; k + 1 < s.people[i].way.length; k += 2) line = extend(line, s.people[i].way[k], s.people[i].way[k + 1]);
  line = extend(line, s.people[0].x, s.people[0].y);
  const rest = going ? restOf(going.walk, going.at) : [];
  for (let k = 0; k + 1 < rest.length; k += 2) line = extend(line, rest[k], rest[k + 1]);
  return line;
}

/** How far the group sees: less after dark. */
export const sightOf = (s: Pick<Street, "dark" | "sees">) => (s.dark ? R.sight * 0.62 : R.sight) * (s.sees ?? 1);
/** Can the group see it? Only what's in the circle round the one in front. */
export function theySee(s: Street, x: number, y: number): boolean {
  const lead = s.people[0];
  return lead !== undefined && (x - lead.x) ** 2 + (y - lead.y) ** 2 <= sightOf(s) ** 2;
}
/** Can any of your people see it: the ones who are out, or the lookout at home? */
export const inSight = (s: Street, d: Dead): boolean => !d.inside && (theySee(s, d.x, d.y) || fromTheWall(s.home, d.x, d.y));

/** The ones in sight, and any that are after your people; not the ones that have dropped, which are no trouble to anybody. There are thousands in the town and this is asked several times
 *  a step, so it's only worked out once for each moment. */
export function near(s: Street): Dead[] {
  const had = worked.get(s.dead);
  if (had && had.lead === s.people[0] && had.home === s.home) return had.list;
  const list = s.dead.filter((d) => d.mood !== "down" && (d.mood === "after" || inSight(s, d)));
  worked.set(s.dead, { lead: s.people[0], home: s.home, list });
  return list;
}
const worked = new WeakMap<Dead[], { lead: Street["people"][0] | undefined; home: Street["home"]; list: Dead[] }>();

export const chased = (s: Street) => s.people.length > 0 && near(s).some((d) => d.mood === "after");

export interface Hearers {
  /** the ones out on the street, by id: every one that would come */
  dead: number[];
  /** and any of the ones that listen, who'd do the telling */
  told: number[];
  /** the nests your people know about, by place in the list */
  nests: number[];
}

/** A line that's been straightened out isn't quite where they'll tread. */
const A_HAIR = 0.1;
/** Who your people can see, or know are asleep, near enough to the line to hear them walk it at a pace, or to be walked
 *  right into however quietly they go (and one that's awake doesn't keep still, so it's given a bit more room). Nothing they do inside their own walls can be heard. */
export function whoHears(s: Street, line: number[], pace: Pace): Hearers {
  const loud = R.heard[pace] * (s.loud ?? 1), ways = outside(s.home, line), off = (x: number, y: number) => ways.reduce((d, way) => Math.min(d, nearestOn(way, x, y).d), Infinity);
  if (ways.length === 0) return { dead: [], told: [], nests: [] };
  const at = (d: Dead) => whereabouts(d).reduce((n, [x, y]) => Math.min(n, off(x, y)), Infinity);
  const all = near(s), hear = all.filter((d) => d.mood !== "after" && at(d) <= Math.max(hearsAt(d, loud) + A_HAIR, R.bumps + (d.mood === "asleep" ? 0.2 : R.sways))), tell = hear.filter(listens);
  const come = new Set(hear.map((d) => d.id));
  for (const e of tell) for (const d of all) if (d.mood === "wandering" && Math.hypot(d.x - e.x, d.y - e.y) <= R.kinds.ear.tells) come.add(d.id);
  return {
    dead: [...come],
    told: tell.map((d) => d.id),
    nests: s.nests.flatMap((n, i) => (n.known && n.asleep > 0 && off(n.door[0], n.door[1]) <= loud * R.throughWalls ? [i] : [])),
  };
}

/** lost: they shake them off. home: they get in behind the wall. still: they get there with them still after them.
 *  caught: they don't get there. */
export type Fate = "lost" | "home" | "still" | "caught";
const BAD: Record<Fate, number> = { lost: 0, home: 0, still: 1, caught: 2 };
export const worse = (a: Fate, b: Fate) => BAD[a] > BAD[b];
const LONGEST = 1500; // steps: five minutes of the game's time

/** Play it out: walk the way at this pace with everything your people know about, and see how it ends. */
export function foretell(s: Street, nav: Nav, going: Going, pace: Pace): { fate: Fate; heard: number; chasers: number; dropped: number } {
  let street: Street = { ...s, dead: near(s), nests: s.nests.map((n) => (n.known ? n : { ...n, asleep: 0 })) };
  let at = going.at, heard = 0, dropped = 0, chasers = street.dead.filter((d) => d.mood === "after").length;
  for (let k = 0; k < LONGEST; k++) {
    const next = step(street, nav, { ...going, at, pace });
    street = next.street;
    at = next.at;
    for (const h of next.happened) {
      if (h.is === "caught") return { fate: "caught", heard, chasers, dropped };
      if (h.is === "heard") heard++;
      if (h.is === "dropped") dropped++;
    }
    const now = street.dead.filter((d) => d.mood === "after").length;
    chasers = Math.max(chasers, now);
    if (street.people.every((p) => atHome(s.home, p.x, p.y))) return { fate: "home", heard, chasers, dropped };
    if (at >= going.walk.total - 1e-6) return { fate: now > 0 ? "still" : "lost", heard, chasers, dropped };
  }
  return { fate: chased(street) ? "still" : "lost", heard, chasers, dropped };
}

/** The three tags for the way ahead, and the one your people would pick themselves (null when none is any good). */
export function choices(s: Street, nav: Nav, going: Going): { tags: Tag[]; best: Pace | null } {
  if (chased(s)) {
    const seen = PACES.map((pace) => ({ pace, ...foretell(s, nav, going, pace) }));
    const tags = seen.map(({ pace, fate, chasers, dropped }) => {
      const one = chasers === 1, first = dropped >= chasers;
      const says = fate === "caught" ? (one ? "it gets us" : "they get us") : fate === "still" ? "still after us" : fate === "home" ? "we get in" : first ? (one ? "it drops first" : "they drop first") : one ? "we lose it" : "we lose them";
      return { pace, says, bad: BAD[fate] > 0 };
    });
    const away = seen.filter((f) => BAD[f.fate] === 0).sort((a, b) => a.heard - b.heard);
    return { tags, best: away[0]?.pace ?? null };
  }
  const line = lineAhead(s, going), all = near(s), asleep = new Set(all.filter((d) => d.mood === "asleep").map((d) => d.id));
  let best: Pace | null = null;
  const tags = PACES.map((pace) => {
    const h = whoHears(s, line, pace);
    const wakes = h.nests.some((i) => s.nests[i].stirring > 0), stirs = h.nests.length > 0;
    if (h.dead.length === 0 && !stirs) best = pace; // the fastest that nobody hears
    const says = h.told.length ? "calls the rest" : wakes ? "wakes them all" : stirs && h.dead.length === 0 ? "they stir" : hearing(h.dead.length, all.length, h.dead.filter((id) => asleep.has(id)).length);
    return { pace, says, bad: h.dead.length > 0 || stirs };
  });
  return { tags, best };
}
