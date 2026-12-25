// What happens on the street, a moment at a time (bible 7.7, 8.2): your people walk the string one behind the other,
// their steps carry, and the dead go by what they hear.
// Pure: the street and what your people are doing go in; the street a moment later, and what happened, come out.
import { roll } from "../lineage/rng";
import { findRoute, straightWay, type Nav } from "../walk/nav";
import { onward, pointAlong, type Walk } from "../walk/walker";
import { atHome, type Home } from "./home";
import { goAlong, lengthOf } from "./lines";
import { R, type Pace } from "./rules";

export interface Person {
  who: string;
  x: number;
  y: number;
  /** the way to the one ahead of them: where that one has walked */
  way: number[];
  /** how far they've walked, for their steps */
  walked: number;
  left: boolean;
  moving: boolean;
}

/** asleep: on its feet in the shade, folded over, and hard of hearing. wandering: hasn't noticed anyone. after: has
 *  noticed your people, and is coming. back: gave up, going back in to sleep */
export type Mood = "asleep" | "wandering" | "after" | "back";

export interface Dead {
  id: number;
  x: number;
  y: number;
  mood: Mood;
  /** the nest it sleeps in, or -1 for one that wanders by day */
  nest: number;
  /** still indoors, on its way out */
  inside: boolean;
  /** seconds before it does the next thing */
  wait: number;
  /** a wanderer keeps near this spot */
  spot: [number, number];
  goal: [number, number] | null;
  /** where it last heard someone */
  heard: [number, number];
  /** how long it has looked about without hearing anything more */
  quiet: number;
  path: number[];
  /** where that path was to lead */
  aim: [number, number] | null;
  dice: number;
  walked: number;
  left: boolean;
  /** which way it walks, its rags and what's left of its hair: only looks */
  walks: number;
  rags: number;
  hair: number;
}

export interface Nest {
  id: string;
  called: string;
  door: [number, number];
  asleep: number;
  /** your people know there are some asleep in here */
  known: boolean;
  /** seconds until they settle again; 0 when they're fast asleep */
  stirring: number;
}

export interface Street {
  /** the hour of the day */
  clock: number;
  /** the ones who are out, in walking order; nobody when they're all at home */
  people: Person[];
  /** the ones near enough to matter */
  dead: Dead[];
  /** the rest of the town's: they stand where they are until your people come nearer */
  away: Dead[];
  /** where your people were when the two were last sorted out */
  sorted: [number, number] | null;
  nests: Nest[];
  nextId: number;
  /** your camp, if there is one here */
  home: Home | null;
  /** after dark they see less far */
  dark?: boolean;
  /** how far this group's steps carry, against anybody's */
  loud?: number;
  /** how much of the usual they can see, in this weather */
  sees?: number;
}

/** What your people are doing: walking a way at a pace, from so far along it. */
export interface Going {
  walk: Walk;
  at: number;
  pace: Pace;
}

export type Happened =
  | { is: "heard"; id: number; woke: boolean }
  | { is: "lost"; id: number }
  | { is: "stirred"; nest: number }
  | { is: "woken"; nest: number }
  | { is: "caught"; who: number };

const far = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const facing = (was: boolean, dx: number) => (dx < -0.02 ? true : dx > 0.02 ? false : was);

/** The first walks to the point given; each of the others is drawn along by the string to the one ahead. Running, they
 *  don't wait for it to pull: everyone runs at once. */
function follow(people: Person[], lead: [number, number], pace: Pace, nav: Nav): Person[] {
  const apart = pace === "run" ? R.apartRunning : R.apart, speed = R.speed[pace];
  const out: Person[] = [];
  people.forEach((me, i) => {
    let x: number, y: number, way: number[] = [];
    if (i === 0) [x, y] = lead;
    else {
      const ahead = out[i - 1];
      way = straightWay(nav, me.x, me.y, ahead.x, ahead.y) ? [ahead.x, ahead.y] : [...me.way, ahead.x, ahead.y];
      const slack = lengthOf([me.x, me.y, ...way]) - apart;
      const go = Math.min(slack, speed * 1.3 * R.tick);
      ({ x, y, way } = go > 0 ? goAlong(me.x, me.y, way, go) : { x: me.x, y: me.y, way });
    }
    const d = far(x, y, me.x, me.y);
    out.push({ ...me, x, y, way, walked: me.walked + d, left: facing(me.left, x - me.x), moving: d > 1e-6 });
  });
  return out;
}

/** The nearest of the people a sound could come from, if it's near enough to hear. */
function nearestOf(people: Person[], x: number, y: number, within: number): Person | null {
  let best: Person | null = null, bd = within;
  for (const p of people) {
    const d = far(p.x, p.y, x, y);
    if (d <= bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** A step towards a place: straight there if nothing's in the way, round by the streets if there is, and as near as it
 *  can get if there's a wall round it. */
function towards(d: Dead, tx: number, ty: number, go: number, nav: Nav): Dead {
  let { path, aim } = d;
  if (straightWay(nav, d.x, d.y, tx, ty)) path = [...(aim = [tx, ty])];
  else if (!aim || far(aim[0], aim[1], tx, ty) > 1) {
    path = findRoute(nav, d.x, d.y, tx, ty)?.pts.slice(2) ?? [];
    aim = [tx, ty];
  }
  const to = goAlong(d.x, d.y, path, go);
  const step = far(to.x, to.y, d.x, d.y);
  return { ...d, x: to.x, y: to.y, path: to.way, aim, walked: d.walked + step, left: facing(d.left, to.x - d.x) };
}

/** Shuffling about near its own spot, resting between. */
function wander(d: Dead, nav: Nav): Dead {
  if (d.goal) {
    const to = towards(d, d.goal[0], d.goal[1], R.wanders * R.tick, nav);
    if (far(to.x, to.y, d.goal[0], d.goal[1]) > 0.01) return to;
    const [r, dice] = roll(d.dice);
    return { ...to, goal: null, wait: R.rests[0] + r * (R.rests[1] - R.rests[0]), dice };
  }
  if (d.wait > 0) return { ...d, wait: d.wait - R.tick };
  let dice = d.dice, a: number, b: number;
  for (let k = 0; k < 4; k++) {
    [a, dice] = roll(dice);
    [b, dice] = roll(dice);
    const x = d.spot[0] + Math.cos(a * 2 * Math.PI) * Math.sqrt(b) * R.wanderWithin, y = d.spot[1] + Math.sin(a * 2 * Math.PI) * Math.sqrt(b) * R.wanderWithin;
    if (straightWay(nav, d.x, d.y, x, y)) return { ...d, goal: [x, y], dice };
  }
  return { ...d, wait: 1, dice };
}

const hears = (d: Dead, p: Person): Dead => ({ ...d, mood: "after", heard: [p.x, p.y], quiet: 0, goal: null, path: [], aim: null, wait: d.mood === "asleep" ? R.wakes : R.startles, left: facing(d.left, p.x - d.x) });

/** How much of a sound one of them takes in. */
export const ears = (d: Pick<Dead, "mood">) => (d.mood === "asleep" ? R.asleepHears : 1);

/** Near enough to your people, or to your wall, for it to matter what they do. */
function minded(s: Street): (d: Dead) => boolean {
  const lead = s.people[0], h = s.home;
  return (d) => (lead !== undefined && (d.x - lead.x) ** 2 + (d.y - lead.y) ** 2 <= R.awake ** 2) || (h !== null && (d.x - h.middle[0]) ** 2 + (d.y - h.middle[1]) ** 2 <= (R.lookout + 20) ** 2);
}

const FURTHER = 100; // map units your people go before anyone looks again who's near enough

/** Sort out who's near enough to matter. There are thousands in the town, and only the ones round your people and your
 *  wall can move or be seen, so the rest are put by until your people have gone some way. */
export function sortOut(s: Street): Street {
  const at = s.people[0] ?? (s.home ? { x: s.home.middle[0], y: s.home.middle[1] } : null);
  if (!at || (s.sorted && far(s.sorted[0], s.sorted[1], at.x, at.y) < FURTHER)) return s;
  const reach = R.awake + FURTHER, dead: Dead[] = [], away: Dead[] = [], h = s.home;
  for (const list of [s.dead, s.away])
    for (const d of list) {
      const matters = d.mood === "after" || d.mood === "back" || (d.x - at.x) ** 2 + (d.y - at.y) ** 2 <= reach ** 2 || (h !== null && (d.x - h.middle[0]) ** 2 + (d.y - h.middle[1]) ** 2 <= (R.lookout + 2 * R.wanderWithin + 20) ** 2);
      (matters ? dead : away).push(d);
    }
  return { ...s, dead, away, sorted: [at.x, at.y] };
}

/** One moment on the street. `at` in the answer is how far along their way your people are now; `runs` = how many times
 *  faster than the street the day's own clock goes. */
export function step(s: Street, nav: Nav, going: Going | null, runs = R.dayRuns): { street: Street; at: number; happened: Happened[] } {
  const dt = R.tick, happened: Happened[] = [], theirs = nav.theirs ?? nav;
  const at = going ? onward(going.walk, going.at, dt, R.speed[going.pace], R.wading) : 0;
  const people = going ? follow(s.people, pointAlong(going.walk, at), going.pace, nav) : s.people.map((p) => (p.moving ? { ...p, moving: false } : p));
  const loud = going ? R.heard[going.pace] * (s.loud ?? 1) : 0;
  // inside your own walls nobody can hear them, or get at them
  const out = people.filter((p) => !atHome(s.home, p.x, p.y)), making = out.filter((p) => p.moving);

  // nests: the first noise stirs them, the next wakes them, a while of quiet lets them settle
  const woken: Dead[] = [];
  let nextId = s.nextId;
  const nests = s.nests.map((n, i) => {
    const by = n.asleep > 0 && loud > 0 ? nearestOf(making, n.door[0], n.door[1], loud * R.throughWalls) : null;
    if (!by) return n.stirring > 0 ? { ...n, stirring: Math.max(0, n.stirring - dt) } : n;
    if (n.stirring <= 0) {
      happened.push({ is: "stirred", nest: i });
      return { ...n, stirring: R.settles };
    }
    happened.push({ is: "woken", nest: i });
    for (let k = 0; k < n.asleep; k++) {
      let dice = (nextId * 7919) >>> 0, a: number, b: number, c: number;
      [a, dice] = roll(dice);
      [b, dice] = roll(dice);
      [c, dice] = roll(dice);
      woken.push({
        id: nextId++, x: n.door[0], y: n.door[1], mood: "after", nest: i, inside: true, wait: R.startles + k * R.comesOut, spot: [n.door[0], n.door[1]], goal: null,
        heard: [by.x, by.y], quiet: 0, path: [], aim: null, dice, walked: 0, left: by.x < n.door[0], walks: Math.floor(a * 3), rags: Math.floor(b * 5), hair: Math.floor(c * 5),
      });
    }
    return { ...n, asleep: 0, stirring: 0 };
  });

  // the dead
  const near = minded(s);
  const dead = s.dead.slice();
  const wentIn = new Set<number>();
  for (let i = 0; i < dead.length; i++) {
    let d = dead[i];
    // nothing happens to the ones nobody could see
    if ((d.mood === "wandering" || d.mood === "asleep") && !near(d)) continue;
    if (d.inside) {
      dead[i] = d.wait > dt ? { ...d, wait: d.wait - dt } : { ...d, wait: 0, inside: false };
      continue;
    }
    const sound = (loud > 0 ? nearestOf(making, d.x, d.y, loud * ears(d)) : null) ?? nearestOf(out, d.x, d.y, R.bumps);
    if (d.mood !== "after") {
      if (sound) {
        happened.push({ is: "heard", id: d.id, woke: d.mood === "asleep" });
        dead[i] = hears(d, sound);
      } else if (d.mood === "wandering") dead[i] = wander(d, theirs);
      else if (d.mood === "back") {
        const door = nests[d.nest].door;
        dead[i] = d = towards(d, door[0], door[1], R.goesBack * dt, theirs);
        if (far(d.x, d.y, door[0], door[1]) < 0.5) wentIn.add(i);
      }
      continue;
    }
    // after your people: to wherever it last heard them
    if (sound) d = { ...d, heard: [sound.x, sound.y], quiet: 0 };
    if (d.wait > 0) {
      dead[i] = { ...d, wait: d.wait - dt };
      continue;
    }
    const [hx, hy] = d.heard;
    const to = towards(d, hx, hy, R.comes * dt, theirs);
    // they don't stand inside one another: whoever is nearer goes first
    const mine = far(to.x, to.y, hx, hy);
    const inTheWay = dead.some((o, j) => j !== i && o.mood === "after" && !o.inside && far(o.x, o.y, to.x, to.y) < 1.7 && far(o.x, o.y, hx, hy) < mine);
    d = inTheWay ? { ...d, path: [], aim: null } : to;
    const got = nearestOf(out, d.x, d.y, R.catches);
    if (got) happened.push({ is: "caught", who: people.indexOf(got) });
    if (!sound && (inTheWay || far(d.x, d.y, hx, hy) < 1 || d.path.length === 0)) d = { ...d, quiet: d.quiet + dt };
    if (d.quiet >= R.givesUp) {
      happened.push({ is: "lost", id: d.id });
      d = d.nest >= 0 ? { ...d, mood: "back", path: [], aim: null, quiet: 0 } : { ...d, mood: "wandering", spot: [d.x, d.y], goal: null, path: [], aim: null, quiet: 0, wait: 2 };
    }
    dead[i] = d;
  }
  for (const i of wentIn) {
    const n = nests[dead[i].nest];
    nests[dead[i].nest] = { ...n, asleep: n.asleep + 1 };
  }

  return {
    street: { ...s, clock: Math.min(Math.max(R.holdsAt, s.clock), s.clock + (dt * runs) / 3600), people, nests, nextId, dead: wentIn.size || woken.length ? dead.filter((_, i) => !wentIn.has(i)).concat(woken) : dead },
    at,
    happened,
  };
}
