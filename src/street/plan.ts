// What will come of going on at each pace, worked out before anyone chooses (bible 8.2). While nobody has noticed them
// it's a matter of who stands within earshot of the way ahead, just as the dashed lines on the ground show it. Once
// they're being chased it's played out quietly beforehand, by the same rules the street runs on, to see how it ends.
import type { Nav } from "../walk/nav";
import { restOf } from "../walk/walker";
import { extend, nearestOn } from "./lines";
import { PACES, R, type Pace } from "./rules";
import { step, type Dead, type Going, type Street } from "./street";
import { hearing } from "./words";

export interface Tag {
  pace: Pace;
  says: string;
  bad: boolean;
}

export const chased = (s: Street) => s.dead.some((d) => d.mood === "after");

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

/** Can your people see it? Only what's in the circle round the one in front. */
export function inSight(s: Street, d: Dead): boolean {
  return !d.inside && Math.hypot(d.x - s.people[0].x, d.y - s.people[0].y) <= R.sight;
}

export interface Hearers {
  /** the ones out on the street, by id */
  dead: number[];
  /** the nests your people know about, by place in the list */
  nests: number[];
}

/** Who your people can see, or know are asleep, near enough to the line to hear them walk it at a pace. */
export function whoHears(s: Street, line: number[], pace: Pace): Hearers {
  const loud = R.heard[pace];
  return {
    dead: s.dead.filter((d) => d.mood !== "after" && inSight(s, d) && nearestOn(line, d.x, d.y).d <= loud).map((d) => d.id),
    nests: s.nests.flatMap((n, i) => (n.known && n.asleep > 0 && nearestOn(line, n.door[0], n.door[1]).d <= loud * R.throughWalls ? [i] : [])),
  };
}

/** lost: they shake them off. still: they get there with them still after them. caught: they don't get there. */
export type Fate = "lost" | "still" | "caught";
const WORSE: Fate[] = ["lost", "still", "caught"];
export const worse = (a: Fate, b: Fate) => WORSE.indexOf(a) > WORSE.indexOf(b);
const LONGEST = 1500; // steps: five minutes of the game's time

/** Play it out: walk the way at this pace with everything your people know about, and see how it ends. */
export function foretell(s: Street, nav: Nav, going: Going, pace: Pace): { fate: Fate; heard: number; chasers: number } {
  let street: Street = { ...s, dead: s.dead.filter((d) => d.mood === "after" || inSight(s, d)), nests: s.nests.map((n) => (n.known ? n : { ...n, asleep: 0 })) };
  let at = going.at, heard = 0, chasers = street.dead.filter((d) => d.mood === "after").length;
  for (let k = 0; k < LONGEST; k++) {
    const next = step(street, nav, { ...going, at, pace });
    street = next.street;
    at = next.at;
    for (const h of next.happened) {
      if (h.is === "caught") return { fate: "caught", heard, chasers };
      if (h.is === "heard") heard++;
    }
    const now = street.dead.filter((d) => d.mood === "after").length;
    chasers = Math.max(chasers, now);
    if (at >= going.walk.total - 1e-6) return { fate: now > 0 ? "still" : "lost", heard, chasers };
  }
  return { fate: chased(street) ? "still" : "lost", heard, chasers };
}

/** The three tags for the way ahead, and the one your people would pick themselves (null when none is any good). */
export function choices(s: Street, nav: Nav, going: Going): { tags: Tag[]; best: Pace | null } {
  if (chased(s)) {
    const seen = PACES.map((pace) => ({ pace, ...foretell(s, nav, going, pace) }));
    const tags = seen.map(({ pace, fate, chasers }) => {
      const one = chasers === 1;
      const says = fate === "caught" ? (one ? "it gets us" : "they get us") : fate === "still" ? "still after us" : one ? "we lose it" : "we lose them";
      return { pace, says, bad: fate !== "lost" };
    });
    const away = seen.filter((f) => f.fate === "lost").sort((a, b) => a.heard - b.heard);
    return { tags, best: away[0]?.pace ?? null };
  }
  const line = lineAhead(s, going), all = s.dead.filter((d) => inSight(s, d)).length;
  let best: Pace | null = null;
  const tags = PACES.map((pace) => {
    const h = whoHears(s, line, pace);
    const wakes = h.nests.some((i) => s.nests[i].stirring > 0), stirs = h.nests.length > 0;
    if (h.dead.length === 0 && !stirs) best = pace; // the fastest that nobody hears
    const says = wakes ? "wakes them all" : h.dead.length > 0 ? hearing(h.dead.length, all) : stirs ? "they stir" : hearing(0, all);
    return { pace, says, bad: h.dead.length > 0 || stirs };
  });
  return { tags, best };
}
