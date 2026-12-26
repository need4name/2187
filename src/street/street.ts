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
  /** a machine, come along: they none of them ever turn round for it */
  it?: boolean;
}

/** asleep: on its feet in the shade, folded over, and hard of hearing. wandering: hasn't noticed anyone. after: has
 *  noticed your people, and is coming. back: gave up, going back in to sleep. drawn: gone to see what that noise was.
 *  down: the heat's had it. It lies where it dropped, and hears nothing, till it's dark */
export type Mood = "asleep" | "wandering" | "after" | "back" | "drawn" | "down";

/** quick: it still has its legs. big: slow, and worth three when it gets hold of you. ear: it stands where it is, hears far
 *  more than the rest, and sets them on you. And the ones out in the sun. slow: it's cooking, and slower all the time.
 *  walks: isn't bothered, and goes up and down. burns: a burst of speed, and then it's finished. hunts: quick, and
 *  doesn't give up */
export type Kind = "quick" | "big" | "ear" | "slow" | "walks" | "burns" | "hunts";
export interface Dead {
  id: number;
  kind?: Kind;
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
  /** how much sun one that's cooking can stand, 0 to 1, and how hot any of them has made itself by running */
  takes?: number;
  hot?: number;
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
  /** the ones who are out, in walking order; nobody when they're all at home */
  people: Person[];
  /** the ones near enough to matter */
  dead: Dead[];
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
  /** how many of the ones who come out of houses aren't like the rest: 0 is none, 1 the usual share */
  kinds?: number;
  /** how far the sun's got with the ones standing in it: 0 in the cool, 1 when the last of them drops */
  sun?: number;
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
  | { is: "caught"; who: number }
  /** one that listens has set `n` more on them */
  | { is: "told"; id: number; n: number }
  /** one that was after them has run itself into the ground */
  | { is: "dropped"; id: number };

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

/** Up and about in daylight, and going somewhere. */
export const patrols = (d: Pick<Dead, "kind">) => d.kind === "walks" || d.kind === "hunts";
/** Everywhere it'll be before it next stops: one that's going somewhere is reckoned to be anywhere along the way. */
export function whereabouts(d: Dead): [number, number][] {
  if (!d.goal || d.mood !== "wandering" || !patrols(d)) return [[d.x, d.y]];
  const [gx, gy] = d.goal, n = Math.ceil(far(d.x, d.y, gx, gy) / 3);
  return Array.from({ length: n + 1 }, (_, k): [number, number] => (n ? [d.x + ((gx - d.x) * k) / n, d.y + ((gy - d.y) * k) / n] : [d.x, d.y]));
}
/** Shuffling about near its own spot, resting between. */
function wander(d: Dead, nav: Nav, sun: number): Dead {
  const on = patrols(d), rests = on ? R.sun.walks.rests : R.rests;
  if (d.goal) {
    const to = towards(d, d.goal[0], d.goal[1], (on ? R.sun.walks.speed : R.wanders * slowness(d, sun)) * R.tick, nav);
    if (far(to.x, to.y, d.goal[0], d.goal[1]) > 0.01) return to;
    const [r, dice] = roll(d.dice);
    return { ...to, goal: null, wait: rests[0] + r * (rests[1] - rests[0]), dice };
  }
  if (d.wait > 0) return { ...d, wait: d.wait - R.tick };
  let dice = d.dice, a: number, b: number;
  for (let k = 0; k < 4; k++) {
    [a, dice] = roll(dice);
    [b, dice] = roll(dice);
    const within = on ? R.sun.walks.within : R.wanderWithin, x = d.spot[0] + Math.cos(a * 2 * Math.PI) * Math.sqrt(b) * within, y = d.spot[1] + Math.sin(a * 2 * Math.PI) * Math.sqrt(b) * within;
    if (straightWay(nav, d.x, d.y, x, y)) return { ...d, goal: [x, y], dice };
  }
  return { ...d, wait: 1, dice };
}

const hears = (d: Dead, p: Person): Dead => ({ ...d, mood: "after", heard: [p.x, p.y], quiet: 0, goal: null, path: [], aim: null, wait: d.mood === "asleep" ? R.wakes : R.startles, left: facing(d.left, p.x - d.x) });

/** What sort one of them is, by where it falls between 0 and 1: that's for good. */
export function kindOf(fall: number, more = 1): Kind | undefined {
  const { quick, big } = R.kinds.share;
  return fall < quick * more ? "quick" : fall < (quick + big) * more ? "big" : undefined;
}
/** And by where it falls a second time, whether it has something in it against the heat. */
export function sunKind(fall: number, more = 1, stage = 0): Kind | undefined {
  const { slow, walks, burns, hunts } = R.sun.share, late = stage >= R.sun.hunts.from ? hunts : 0;
  return fall < late * more ? "hunts" : fall < (late + walks) * more ? "walks" : fall < (late + walks + burns) * more ? "burns" : fall < (late + walks + burns + slow) * more ? "slow" : undefined;
}
export const inTheSun = (kind: Kind | undefined) => kind === "slow" || kind === "walks" || kind === "burns" || kind === "hunts";
/** Any of the rest might stand and listen, but only for a day at a time: so there's no street they hold for ever. */
export const listensToday = (fall: number, day: number, more = 1) => (fall * 7919 + day * 0.6180339887) % 1 < R.kinds.share.ear * more;

/** How much of a sound one of them takes in. */
export const ears = (d: Pick<Dead, "mood" | "kind">) => (d.mood === "asleep" ? R.asleepHears : listens(d) ? R.kinds.ear.hears : 1);
/** How near a sound has to be for this one to take it in. One that listens hears a long way, but never from where your
 *  people couldn't have seen it first. */
export const hearsAt = (d: Pick<Dead, "mood" | "kind">, loud: number) => (listens(d) || d.kind === "hunts" ? Math.max(loud, Math.min(loud * (d.kind === "hunts" ? R.sun.hunts.hears : R.kinds.ear.hears), R.kinds.ear.most)) : loud * ears(d));
/** Is it one of the ones that stand and listen, and hasn't been walked into yet? */
export const listens = (d: Pick<Dead, "mood" | "kind">) => d.kind === "ear" && d.mood === "wandering";
/** How far gone one that's cooking is, 0 to 1: at 1 it drops. */
export const cooked = (d: Pick<Dead, "kind" | "takes" | "hot">, sun: number) => (d.kind === "slow" ? Math.min(1, (sun + (d.hot ?? 0)) / (d.takes ?? 1)) : 0);
const slowness = (d: Dead, sun: number) => 1 - (1 - R.sun.slow.slowest) * cooked(d, sun);
/** How fast it comes. */
const comes = (d: Dead, dark: boolean, sun: number) => {
  const k = d.kind;
  return R.comes * (k === "quick" ? (dark ? R.kinds.quick.afterDark : R.kinds.quick.speed) : k === "big" ? R.kinds.big.speed : k === "slow" ? slowness(d, sun) : k === "burns" ? R.sun.burns.speed : k === "hunts" ? R.sun.hunts.speed : 1);
};
/** What a moment's running does to it: the ones that burn are finished in seconds, and it's hot work for any that's cooking. */
function heated(d: Dead, dt: number, sun: number): Dead {
  if (d.kind === "burns") return { ...d, hot: (d.hot ?? 0) + (dt / R.sun.burns.burst) * (1 + R.sun.burns.hotter * sun) };
  return d.kind === "slow" && sun > 0 ? { ...d, hot: (d.hot ?? 0) + R.sun.slow.running * dt } : d;
}
const finished = (d: Dead, sun: number) => (d.kind === "burns" ? (d.hot ?? 0) >= 1 : d.kind === "slow" && sun > 0 && cooked(d, sun) >= 1);
const givesUp = (d: Dead) => (d.kind === "walks" ? R.sun.walks.givesUp : d.kind === "hunts" ? R.sun.hunts.givesUp : R.givesUp);
/** How many ordinary ones it's worth in a fight. */
export const worth = (d: Pick<Dead, "kind">) => (d.kind === "big" ? R.kinds.big.counts : d.kind === "quick" ? R.kinds.quick.counts : d.kind === "burns" ? R.sun.burns.counts : d.kind === "hunts" ? R.sun.hunts.counts : 1);

/** Near enough to your people, or to your wall, for it to matter what they do. */
function minded(s: Street): (d: Dead) => boolean {
  const lead = s.people[0], h = s.home;
  return (d) => (lead !== undefined && (d.x - lead.x) ** 2 + (d.y - lead.y) ** 2 <= R.awake ** 2) || (h !== null && (d.x - h.middle[0]) ** 2 + (d.y - h.middle[1]) ** 2 <= (R.lookout + 20) ** 2);
}

/** One moment on the street. `at` in the answer is how far along their way your people are now. */
export function step(s: Street, nav: Nav, going: Going | null): { street: Street; at: number; happened: Happened[] } {
  const dt = R.tick, happened: Happened[] = [], theirs = nav.theirs ?? nav;
  const at = going ? onward(going.walk, going.at, dt, R.speed[going.pace], R.wading) : 0;
  const people = going ? follow(s.people, pointAlong(going.walk, at), going.pace, nav) : s.people.map((p) => (p.moving ? { ...p, moving: false } : p));
  const loud = going ? R.heard[going.pace] * (s.loud ?? 1) : 0;
  // inside your own walls nobody can hear them, or get at them
  const out = people.filter((p) => !p.it && !atHome(s.home, p.x, p.y)), making = out.filter((p) => p.moving);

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
      let dice = (nextId * 7919) >>> 0, a: number, b: number, c: number, e: number;
      [a, dice] = roll(dice);
      [b, dice] = roll(dice);
      [c, dice] = roll(dice);
      [e, dice] = roll(dice);
      woken.push({
        id: nextId++, x: n.door[0], y: n.door[1], mood: "after", nest: i, inside: true, wait: R.startles + k * R.comesOut, spot: [n.door[0], n.door[1]], goal: null,
        heard: [by.x, by.y], quiet: 0, path: [], aim: null, dice, walked: 0, left: by.x < n.door[0], walks: Math.floor(a * 3), rags: Math.floor(b * 5), hair: Math.floor(c * 5), kind: kindOf(e, s.kinds ?? 0),
      });
    }
    return { ...n, asleep: 0, stirring: 0 };
  });

  // the dead
  const near = minded(s), sun = s.dark ? 0 : (s.sun ?? 0);
  const dead = s.dead.slice();
  const wentIn = new Set<number>();
  for (let i = 0; i < dead.length; i++) {
    let d = dead[i];
    if (d.mood === "down") {
      // it's cooled off. Not that it would get up under anybody's feet
      if (s.dark && !people.some((p) => far(p.x, p.y, d.x, d.y) < R.tooClose * 2)) dead[i] = d.wait > dt ? { ...d, wait: d.wait - dt } : { ...d, mood: "wandering", hot: 0, spot: [d.x, d.y], goal: null, path: [], aim: null, quiet: 0, wait: 2 };
      continue;
    }
    if (finished(d, sun)) {
      if (d.mood === "after") happened.push({ is: "dropped", id: d.id });
      dead[i] = { ...d, mood: "down", goal: null, path: [], aim: null, quiet: 0, wait: 3 + (d.id % 23) };
      continue;
    }
    // nothing happens to the ones nobody could see
    if ((d.mood === "wandering" || d.mood === "asleep") && !near(d)) continue;
    if (d.inside) {
      dead[i] = d.wait > dt ? { ...d, wait: d.wait - dt } : { ...d, wait: 0, inside: false };
      continue;
    }
    const sound = (loud > 0 ? nearestOf(making, d.x, d.y, hearsAt(d, loud)) : null) ?? nearestOf(out, d.x, d.y, R.bumps);
    if (d.mood !== "after") {
      if (sound && listens(d) && far(sound.x, sound.y, d.x, d.y) > R.bumps) {
        // it doesn't come itself. It tells the ones round it, and goes on telling them for as long as it can hear you
        let n = 0;
        for (let j = 0; j < dead.length; j++) {
          const o = dead[j];
          if (j === i || o.inside || o.mood === "asleep" || o.mood === "down" || listens(o) || far(o.x, o.y, d.x, d.y) > R.kinds.ear.tells) continue;
          if (o.mood !== "after") {
            happened.push({ is: "heard", id: o.id, woke: false });
            n++;
          }
          dead[j] = o.mood === "after" ? { ...o, heard: [sound.x, sound.y], quiet: 0 } : hears(o, sound);
        }
        if (n) happened.push({ is: "told", id: d.id, n });
      } else if (sound) {
        happened.push({ is: "heard", id: d.id, woke: d.mood === "asleep" });
        dead[i] = hears(d, sound);
      } else if (d.mood === "wandering") dead[i] = listens(d) ? d : wander(d, theirs, sun);
      else if (d.mood === "drawn") {
        if (d.wait > 0) dead[i] = { ...d, wait: d.wait - dt };
        else {
          const to = towards(d, d.heard[0], d.heard[1], R.tricks.goes * dt, theirs);
          // there's nothing there. It stands and looks at it all the same
          dead[i] = far(to.x, to.y, d.heard[0], d.heard[1]) < 0.5 || to.path.length === 0 ? { ...to, mood: "wandering", spot: [to.x, to.y], goal: null, path: [], aim: null, wait: R.tricks.looks } : to;
        }
      } else if (d.mood === "back") {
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
    d = heated(d, dt, sun);
    const to = towards(d, hx, hy, comes(d, !!s.dark, sun) * dt, theirs);
    // they don't stand inside one another: whoever is nearer goes first
    const mine = far(to.x, to.y, hx, hy);
    const inTheWay = dead.some((o, j) => j !== i && o.mood === "after" && !o.inside && far(o.x, o.y, to.x, to.y) < 1.7 && far(o.x, o.y, hx, hy) < mine);
    d = inTheWay ? { ...d, path: [], aim: null } : to;
    const got = nearestOf(out, d.x, d.y, R.catches);
    if (got) happened.push({ is: "caught", who: people.indexOf(got) });
    if (!sound && (inTheWay || far(d.x, d.y, hx, hy) < 1 || d.path.length === 0)) d = { ...d, quiet: d.quiet + dt };
    if (d.quiet >= givesUp(d)) {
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
    street: { ...s, people, nests, nextId, dead: wentIn.size || woken.length ? dead.filter((_, i) => !wentIn.has(i)).concat(woken) : dead },
    at,
    happened,
  };
}
