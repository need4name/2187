// The dead of the whole town, one lasting crowd (bible 7.7). By day some wander and more sleep on their feet in the
// shade; after dark they're all about, and more come out of the houses. The ones with something in them against the heat
// (bible 7.3) are out in the open whatever the time. Only the ones near your people or your wall are
// moved. When you're walking with a group, src/street takes the ones round it over and they walk by its rules; the
// rest of the time what they do here is only to be looked at. Nights at the wall are settled by src/world/night.ts.
import { hashSeed } from "../lineage/rng";
import { scatter, type Placed } from "../street/scatter";
import { R } from "../street/rules";
import { cooked, inTheSun, kindOf, listensToday, patrols, sunKind, type Dead } from "../street/street";
import { straightWay, type Nav } from "../walk/nav";
import { inside, onRing } from "../world/land";
import { POSTS, type P, type Post, type Siege } from "../world/types";
import type { Rim } from "./rim";

const CELL = 64, ROAM = 14, FURTHEST = R.sun.walks.within;
export interface Eye {
  x: number;
  y: number;
  r: number;
}
/** a quick die of its own, for things that are only to be looked at */
export class Quick {
  constructor(private s: number) {}
  next() {
    this.s = (Math.imul(this.s ^ (this.s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((this.s ^ (this.s >>> 13)) >>> 0) / 4294967296;
  }
}

/** Where none of them are put by day: inside anybody's wall, or leaning on the outside of it. */
export function offTheirGround(rings: readonly (readonly P[])[], gap = 24): (x: number, y: number) => boolean {
  const boxes = rings.map((r) => [Math.min(...r.map((p) => p[0])) - gap, Math.min(...r.map((p) => p[1])) - gap, Math.max(...r.map((p) => p[0])) + gap, Math.max(...r.map((p) => p[1])) + gap]);
  return (x, y) => rings.some((r, i) => {
    const b = boxes[i];
    if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) return false;
    if (inside(r, x, y)) return true;
    const [px, py] = onRing(r, x, y);
    return Math.hypot(px - x, py - y) < gap;
  });
}
const standing = (id: number, seed: number, p: Placed): Dead => ({
  id, x: p.x, y: p.y, walks: p.walks, rags: p.rags, hair: p.hair, left: p.left, mood: p.asleep ? "asleep" : "wandering", nest: -1, inside: false, wait: 0, spot: [p.x, p.y], goal: null, heard: [p.x, p.y], quiet: 0, path: [], aim: null, dice: hashSeed(seed, `dead:${id}`), walked: 0,
});

export class Crowd {
  readonly byDay: Dead[];
  readonly byNight: Dead[];
  private grid = new Map<number, Dead[]>();
  private rank: Float32Array;
  /** where each one falls between 0 and 1: which of them aren't like the rest */
  private sort: Float32Array;
  /** and whether it has something in it against the heat */
  private warm: Float32Array;
  private more = -1;
  private day = -1;
  private stage = -1;
  /** the ones the sun's getting to, and how far it's got */
  private sunned: Dead[] = [];
  private sun = 0;
  private shade: Uint8Array;
  private die = new Quick(77);
  dark = false;
  /** how many of them there still are, 0 to 1; and how cold it is: in the cold the ones indoors come out by day too */
  left = 1;
  cold = 0;
  private extra: Dead[] = [];
  /** the ones somebody's walking past just now: src/game/foot.ts moves those */
  taken = new Set<number>();

  constructor(nav: Nav, seed: number, area: number, keepOff: (x: number, y: number) => boolean) {
    const day = scatter(nav, seed, area, keepOff), night = scatter(nav, seed + 1, area, keepOff).filter((p, i) => !p.asleep || i % 3 === 0);
    this.byDay = day.map((p, i) => standing(i, seed, p));
    this.byNight = night.map((p, i) => ({ ...standing(day.length + i, seed, p), mood: "wandering" as const }));
    this.rank = new Float32Array(day.length + night.length);
    this.shade = new Uint8Array(day.length + night.length);
    this.sort = new Float32Array(day.length + night.length);
    this.warm = new Float32Array(day.length + night.length);
    const [least, most] = R.sun.slow.takes;
    for (const d of [...this.byDay, ...this.byNight]) {
      this.sort[d.id] = (hashSeed(seed, `k${d.id}`) % 10007) / 10007;
      this.rank[d.id] = (hashSeed(seed, `r${d.id}`) % 10007) / 10007;
      this.warm[d.id] = (hashSeed(seed, `w${d.id}`) % 10007) / 10007;
      d.takes = least + (most - least) * ((hashSeed(seed, `t${d.id}`) % 10007) / 10007);
      this.shade[d.id] = d.mood === "asleep" ? 1 : 0;
      const k = Math.floor(d.spot[1] / CELL) * 4096 + Math.floor(d.spot[0] / CELL), l = this.grid.get(k);
      if (l) l.push(d);
      else this.grid.set(k, [d]);
    }
    this.sorts(1, 0, 0);
  }
  /** More of them turn out not to be like the rest, the further on things get. The ones that stand and listen take it in
   *  turns, a day each; those that sleep in the shade never do. */
  sorts(more: number, day: number, stage: number) {
    if (more === this.more && day === this.day && stage === this.stage) return;
    this.more = more;
    this.day = day;
    this.stage = stage;
    for (const l of [this.byDay, this.byNight]) for (const d of l) {
      const shade = this.shade[d.id];
      d.kind = kindOf(this.sort[d.id], more) ?? (shade ? undefined : (sunKind(this.warm[d.id], more, stage) ?? (listensToday(this.sort[d.id], day, more) ? "ear" : undefined)));
    }
    this.sunned = [...this.byDay, ...this.byNight].filter((d) => d.kind === "slow");
    this.drops();
  }
  /** Is this one out just now? */
  isOut = (d: Dead) => !d.inside && (d.id >= this.rank.length || this.rank[d.id] < this.left * (d.id < this.byDay.length ? 1 : this.dark ? 0.7 : inTheSun(d.kind) ? 1 : this.cold * 0.5));
  /** Night falls, or it gets light. */
  turn(dark: boolean) {
    if (dark === this.dark) return;
    this.dark = dark;
    for (const l of [this.byDay, this.byNight]) for (const d of l) {
      if (d.mood === "down") Object.assign(d, { mood: "wandering", hot: 0 });
      if (this.shade[d.id]) d.mood = dark ? "wandering" : "asleep";
    }
    this.drops();
  }
  /** The day gets hotter, or it goes over: one by one the ones it's cooking lie down in the road. */
  cook(sun: number) {
    if (Math.abs(sun - this.sun) < 0.004) return;
    this.sun = sun;
    this.drops();
  }
  private drops() {
    for (const d of this.sunned) if (!this.taken.has(d.id)) {
      const down = !this.dark && this.sun > 0 && cooked(d, this.sun) >= 1;
      if (down !== (d.mood === "down") && (down || d.kind === "slow")) Object.assign(d, { mood: down ? "down" : "wandering", path: [], goal: null });
    }
  }
  /** Everyone who's out within reach of somewhere. */
  near({ x, y, r }: Eye): Dead[] {
    const out: Dead[] = [], far = r + Math.max(ROAM, FURTHEST);
    for (let j = Math.floor((y - far) / CELL); j <= Math.floor((y + far) / CELL); j++)
      for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i++)
        for (const d of this.grid.get(j * 4096 + i) ?? []) if (this.isOut(d) && (d.x - x) ** 2 + (d.y - y) ** 2 <= r * r) out.push(d);
    return out;
  }
  /** Some have come out of a house and won't be going back in. */
  add(d: Dead): Dead {
    const at = { ...d, id: this.rank.length + this.extra.length };
    this.extra.push(at);
    const k = Math.floor(at.spot[1] / CELL) * 4096 + Math.floor(at.spot[0] / CELL), l = this.grid.get(k);
    if (l) l.push(at);
    else this.grid.set(k, [at]);
    return at;
  }
  /** Nobody of theirs is left inside these walls. */
  clear(inside: (x: number, y: number) => boolean) {
    for (const l of this.grid.values()) for (const d of l) if (inside(d.x, d.y)) d.inside = true;
  }
  /** Move one to where it's got to: it keeps about there from now on, and it's as hot as it was. */
  settle(d: Dead, x: number, y: number, as: Pick<Dead, "mood" | "hot"> = {} as Dead) {
    const from = this.grid.get(Math.floor(d.spot[1] / CELL) * 4096 + Math.floor(d.spot[0] / CELL)), k = Math.floor(y / CELL) * 4096 + Math.floor(x / CELL), i = from?.indexOf(d) ?? -1;
    if (i >= 0) from!.splice(i, 1);
    Object.assign(d, { x, y, spot: [x, y], goal: null, path: [], aim: null, hot: as.hot ?? 0, ...(as.mood === "down" ? { mood: "down" } : {}) });
    const l = this.grid.get(k);
    if (l) l.push(d);
    else this.grid.set(k, [d]);
  }
  /** A little shuffling about, near where they always are. */
  stir(list: readonly Dead[], seconds: number, nav: Nav, speed = 2.2) {
    for (const d of list) {
      if (d.mood === "asleep" || d.mood === "down" || d.kind === "ear" || this.taken.has(d.id)) continue;
      const on = patrols(d), fast = on ? speed * 2 : speed * (d.kind === "slow" ? 1 - 0.6 * cooked(d, this.sun) : 1);
      if (d.path.length < 2) {
        d.wait -= seconds;
        if (d.wait > 0) continue;
        d.wait = 1.5 + this.die.next() * (on ? 3 : 6);
        const a = this.die.next() * Math.PI * 2, far = this.die.next() * (on ? FURTHEST : ROAM), tx = d.spot[0] + Math.cos(a) * far, ty = d.spot[1] + Math.sin(a) * far * 0.8;
        if (straightWay(nav, d.x, d.y, tx, ty)) d.path = [tx, ty];
        continue;
      }
      const dx = d.path[0] - d.x, dy = d.path[1] - d.y, long = Math.hypot(dx, dy), go = Math.min(long, fast * seconds);
      if (long < 0.3) {
        d.path = [];
        continue;
      }
      d.x += (dx / long) * go;
      d.y += (dy / long) * go;
      d.walked += go;
      if (Math.abs(dx) > 0.4) d.left = dx < 0;
    }
  }
}

// ------------------------------------------------------------------------------------------ outside your wall
export interface Agent {
  id: number;
  x: number;
  y: number;
  post: Post;
  is: "coming" | "at" | "in" | "about" | "off" | "gone";
  slot: number;
  walks: number;
  rags: number;
  hair: number;
  left: boolean;
  walked: number;
  /** a big one, or the one that only stands there */
  kind?: "big" | "still";
}
export interface Lying {
  x: number;
  y: number;
  how: string;
  rags: number;
  left: boolean;
}
const MOST_AT = 46, MOST_COMING = 60, MOST_IN = 14, MOST_ABOUT = 44, MOST_LYING = 34;

/** The ones at the wall by night: as many as the rules say are on each stretch, up to as many as there's room to draw. */
export class Outside {
  list: Agent[] = [];
  lying: Lying[] = [];
  private die = new Quick(4242);
  private next = 1e6;
  /** nobody's looked yet, so whoever's there has been there a while */
  private fresh = true;

  private make(post: Post, is: Agent["is"], x: number, y: number): Agent {
    const d = this.die;
    const a: Agent = { id: this.next++, x, y, post, is, slot: Math.floor(d.next() * 997), walks: Math.floor(d.next() * 3), rags: Math.floor(d.next() * 5), hair: Math.floor(d.next() * 5), left: d.next() < 0.5, walked: d.next() * 9 };
    this.list.push(a);
    return a;
  }
  private farOut(rim: Rim, post: Post): P {
    const home = rim.walls, [x, y] = rim.spot(post, Math.floor(this.die.next() * 400), 0), dx = x - home.middle[0], dy = y - home.middle[1], long = Math.hypot(dx, dy) || 1, far = 70 + this.die.next() * 90, side = (this.die.next() - 0.5) * 80;
    return [x + (dx / long) * far - (dy / long) * side, y + (dy / long) * far + (dx / long) * side];
  }
  private fall(a: Agent) {
    a.is = "gone";
    this.list = this.list.filter((q) => q !== a);
    this.lying.push({ x: a.x, y: a.y, how: this.die.next() < 0.5 ? "back" : "side", rags: a.rags, left: a.left });
    if (this.lying.length > MOST_LYING) this.lying.shift();
  }
  /** Match what's on the map to what the rules say; `about` = how many are only hanging round. `quick`: no time to walk. */
  match(rim: Rim, s: Siege | null, about: number, quick = false) {
    const dead = s?.who === "dead" && !s.done ? s : null, want = (is: Agent["is"], post: Post | null = null) => this.list.filter((a) => a.is === is && !a.kind && (post === null || a.post === post)), odd = (kind: Agent["kind"]) => this.list.filter((a) => a.kind === kind && a.is !== "off");
    if (dead) {
      for (const p of POSTS) {
        const have = want("at", p), n = Math.min(MOST_AT, dead.on[p]);
        for (let k = have.length; k < n; k++) {
          const near = want("coming", p)[0] ?? want("coming")[0] ?? want("about", p)[0] ?? this.make(p, "coming", ...this.farOut(rim, p));
          near.is = "at";
          near.post = p;
        }
        for (const a of have.slice(n)) this.fall(a);
      }
      // the big ones, each at its own bit of wall, and the one that stands off and never comes nearer
      const bigs = odd("big");
      for (const [k, b] of dead.bigs.entries()) {
        const slot = 5 * Math.floor(this.die.next() * 60), a = bigs[k] ?? Object.assign(this.make(b.at, "at", ...(this.fresh || quick ? rim.spot(b.at, slot, 6) : this.farOut(rim, b.at))), { kind: "big" as const, slot });
        a.post = b.at;
      }
      for (const a of bigs.slice(dead.bigs.length)) this.fall(a);
      const still = odd("still")[0];
      if (dead.ear && !still) Object.assign(this.make(dead.ear, "at", ...(this.fresh || quick ? rim.spot(dead.ear, 7, 62) : this.farOut(rim, dead.ear))), { kind: "still" as const, slot: 7 });
      else if (!dead.ear && still) this.fall(still);
      const inside = want("in"), n = Math.min(MOST_IN, dead.inside);
      for (let k = inside.length; k < n; k++) {
        const from = dead.broke[dead.broke.length - 1] ?? dead.from, near = want("at", from)[0] ?? this.make(from, "in", ...rim.spot(from, k, 4));
        near.is = "in";
      }
      for (const a of inside.slice(n)) this.fall(a);
      const coming = want("coming"), m = Math.min(MOST_COMING, dead.coming);
      for (let k = coming.length; k < m; k++) this.make(dead.from, "coming", ...this.farOut(rim, dead.from));
      for (const a of coming.slice(m)) a.is = "off";
    } else for (const a of this.list) if (a.is !== "about") a.is = "off"; // whoever was at the wall drifts off
    const have = want("about"), n = Math.min(MOST_ABOUT, about);
    for (const a of have.slice(n)) a.is = "off";
    for (let k = have.length; k < n; k++) {
      const back = want("off")[0], p = POSTS[Math.floor(this.die.next() * POSTS.length)];
      if (back) back.is = "about";
      else {
        const a = this.make(p, "about", ...this.farOut(rim, p));
        if (this.fresh || quick) [a.x, a.y] = rim.spot(p, a.slot, 16 + (a.slot % 12) * 7);
      }
    }
    this.fresh = false;
    if (quick) this.list = this.list.filter((a) => a.is !== "off");
  }
  /** A night nobody watched: leave some of what it left behind lying about. */
  after(rim: Rim, killed: number) {
    this.lying = [];
    for (let k = 0; k < Math.min(18, Math.round(killed)); k++) {
      const p = POSTS[Math.floor(this.die.next() * POSTS.length)], [x, y] = rim.spot(p, Math.floor(this.die.next() * 300), 9 + this.die.next() * 26);
      this.lying.push({ x, y, how: this.die.next() < 0.5 ? "back" : "side", rags: Math.floor(this.die.next() * 5), left: this.die.next() < 0.5 });
    }
  }
  step(rim: Rim, seconds: number): boolean {
    const { middle } = rim.walls;
    let moved = false;
    for (const a of this.list) {
      let to: P, speed = 7;
      if (a.is === "at") to = rim.spot(a.post, a.slot, a.kind === "still" ? 62 : 6 + (a.slot % 5) * 3.4);
      else if (a.is === "in") to = [middle[0] + Math.cos(a.slot) * 34, middle[1] - 26 + Math.sin(a.slot) * 24];
      else if (a.is === "coming") to = rim.spot(a.post, a.slot, 40 + (a.slot % 9) * 9);
      else if (a.is === "off") {
        to = rim.spot(a.post, a.slot, 210);
        speed = 4.5;
      } else {
        to = rim.spot(a.post, a.slot, 16 + (a.slot % 12) * 7);
        if (Math.abs(to[0] - a.x) + Math.abs(to[1] - a.y) < 26) speed = 2.4;
        else speed = 9;
      }
      if (a.is !== "in" && Math.hypot(to[0] - a.x, to[1] - a.y) > 30) {
        // round the outside of the wall, never through it
        const ax = a.x - middle[0], ay = a.y - middle[1], from = Math.atan2(ay, ax);
        let turn = Math.atan2(to[1] - middle[1], to[0] - middle[0]) - from;
        turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
        if (Math.abs(turn) > 0.5) {
          const far = Math.max(Math.hypot(ax, ay), Math.hypot(to[0] - middle[0], to[1] - middle[1])), next = from + Math.sign(turn) * 0.3;
          to = [middle[0] + Math.cos(next) * far, middle[1] + Math.sin(next) * far];
          if (inside(rim.walls.ring, ...to)) to = [middle[0] + Math.cos(next) * far * 1.4, middle[1] + Math.sin(next) * far * 1.4];
        }
      }
      const dx = to[0] - a.x, dy = to[1] - a.y, long = Math.hypot(dx, dy), go = Math.min(long, speed * seconds);
      if (long < 1.2) {
        if (a.is === "off") a.is = "gone";
        else if (a.is === "about" && this.die.next() < seconds * 0.12) a.slot = Math.floor(this.die.next() * 997);
        else if (a.is === "at" && a.kind !== "still") a.walked += seconds * (a.kind ? 1.1 : this.die.next() < 0.5 ? 1.4 : 0);
        continue;
      }
      a.x += (dx / long) * go;
      a.y += (dy / long) * go;
      a.walked += go;
      moved = true;
      if (Math.abs(dx) > 0.5) a.left = dx < 0;
    }
    this.list = this.list.filter((a) => a.is !== "gone");
    return moved;
  }
}
