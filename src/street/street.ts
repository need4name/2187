// What happens on the street, a moment at a time (bible 7.7, 8.2): your people walk the string one behind the other,
// their steps carry, and the dead go by what they hear.
// Pure: the street and what your people are doing go in; the street a moment later, and what happened, come out.
import { roll } from "../lineage/rng";
import { findRoute, straightWay, type Nav } from "../walk/nav";
import { onward, pointAlong, type Walk } from "../walk/walker";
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

/** wandering: hasn't noticed anyone. after: has noticed your people, and is coming. back: gave up, going back in to sleep */
export type Mood = "wandering" | "after" | "back";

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
  people: Person[];
  dead: Dead[];
  nests: Nest[];
  nextId: number;
}

/** What your people are doing: walking a way at a pace, from so far along it. */
export interface Going {
  walk: Walk;
  at: number;
  pace: Pace;
}

export type Happened =
  | { is: "heard"; id: number }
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

/** A step towards a place: straight there if nothing's in the way, round by the streets if there is. */
function towards(d: Dead, tx: number, ty: number, go: number, nav: Nav): Dead {
  let path = d.path;
  if (straightWay(nav, d.x, d.y, tx, ty)) path = [tx, ty];
  else if (path.length < 2 || far(path[path.length - 2], path[path.length - 1], tx, ty) > 1) path = findRoute(nav, d.x, d.y, tx, ty)?.pts.slice(2) ?? [];
  const to = goAlong(d.x, d.y, path, go);
  const step = far(to.x, to.y, d.x, d.y);
  return { ...d, x: to.x, y: to.y, path: to.way, walked: d.walked + step, left: facing(d.left, to.x - d.x) };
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

const hears = (d: Dead, p: Person): Dead => ({ ...d, mood: "after", heard: [p.x, p.y], quiet: 0, goal: null, path: [], wait: R.startles, left: facing(d.left, p.x - d.x) });

/** One moment on the street. `at` in the answer is how far along their way your people are now. */
export function step(s: Street, nav: Nav, going: Going | null): { street: Street; at: number; happened: Happened[] } {
  const dt = R.tick, happened: Happened[] = [];
  const at = going ? onward(going.walk, going.at, dt, R.speed[going.pace], R.wading) : 0;
  const people = going ? follow(s.people, pointAlong(going.walk, at), going.pace, nav) : s.people.map((p) => (p.moving ? { ...p, moving: false } : p));
  const loud = going ? R.heard[going.pace] : 0;
  const making = people.filter((p) => p.moving);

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
        heard: [by.x, by.y], quiet: 0, path: [], dice, walked: 0, left: by.x < n.door[0], walks: Math.floor(a * 3), rags: Math.floor(b * 5), hair: Math.floor(c * 5),
      });
    }
    return { ...n, asleep: 0, stirring: 0 };
  });

  // the dead
  const lead = people[0];
  const dead = s.dead.slice();
  const wentIn = new Set<number>();
  for (let i = 0; i < dead.length; i++) {
    let d = dead[i];
    if (d.mood === "wandering" && far(d.x, d.y, lead.x, lead.y) > R.awake) continue;
    if (d.inside) {
      dead[i] = d.wait > dt ? { ...d, wait: d.wait - dt } : { ...d, wait: 0, inside: false };
      continue;
    }
    const sound = (loud > 0 ? nearestOf(making, d.x, d.y, loud) : null) ?? nearestOf(people, d.x, d.y, R.bumps);
    if (d.mood !== "after") {
      if (sound) {
        happened.push({ is: "heard", id: d.id });
        dead[i] = hears(d, sound);
      } else if (d.mood === "wandering") dead[i] = wander(d, nav);
      else {
        const door = nests[d.nest].door;
        dead[i] = d = towards(d, door[0], door[1], R.goesBack * dt, nav);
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
    const to = towards(d, hx, hy, R.comes * dt, nav);
    // they don't stand inside one another: whoever is nearer goes first
    const mine = far(to.x, to.y, hx, hy);
    const inTheWay = dead.some((o, j) => j !== i && o.mood === "after" && !o.inside && far(o.x, o.y, to.x, to.y) < 1.7 && far(o.x, o.y, hx, hy) < mine);
    d = inTheWay ? { ...d, path: [] } : to;
    const got = nearestOf(people, d.x, d.y, R.catches);
    if (got) happened.push({ is: "caught", who: people.indexOf(got) });
    if (!sound && (inTheWay || far(d.x, d.y, hx, hy) < 1 || d.path.length === 0)) d = { ...d, quiet: d.quiet + dt };
    if (d.quiet >= R.givesUp) {
      happened.push({ is: "lost", id: d.id });
      d = d.nest >= 0 ? { ...d, mood: "back", path: [], quiet: 0 } : { ...d, mood: "wandering", spot: [d.x, d.y], goal: null, path: [], quiet: 0, wait: 2 };
    }
    dead[i] = d;
  }
  for (const i of wentIn) {
    const n = nests[dead[i].nest];
    nests[dead[i].nest] = { ...n, asleep: n.asleep + 1 };
  }

  return {
    street: { clock: Math.min(Math.max(R.holdsAt, s.clock), s.clock + dt / 3600), people, nests, nextId, dead: wentIn.size || woken.length ? dead.filter((_, i) => !wentIn.has(i)).concat(woken) : dead },
    at,
    happened,
  };
}
