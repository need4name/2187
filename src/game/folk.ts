// Everybody inside a wall, as you'd see them from above: each about their job, walking from one thing to the next. What
// they're doing is decided by the world's rules; where they stand to do it is decided here, and changes nothing.
import type { Thing, Tint } from "../camp/look";
import { SIZE } from "../camp/things";
import { goAlong } from "../street/lines";
import { hourOf, isDark } from "../world/calendar";
import type { Grounds } from "../world/content";
import { afterDark } from "../world/home";
import { inside, onRing } from "../world/land";
import { hands } from "../world/night";
import { ageOf, athome, isChild } from "../world/people";
import { POSTS, type Camp, type P, type World } from "../world/types";
import { Quick } from "./crowd";
import type { Body } from "./messages";
import type { Rim } from "./rim";
import type { Town } from "./town";

interface Soul extends Body {
  way: number[];
  /** where they spend their time, and what that's for */
  spot: P;
  doing: string;
  indoors: boolean;
  wait: number;
}
interface Yard {
  ring: readonly P[];
  gate: P;
  middle: P;
  fire: P;
  things: readonly Thing[];
}
const PACE = 6, HURRY = 13, APART = 7;

export class Folk {
  private souls = new Map<string, Soul>();
  private die: Quick;
  constructor(private tint: Tint, private yours: boolean, seed: number) {
    this.die = new Quick(seed);
  }
  get list(): Body[] {
    return [...this.souls.values()].filter((s) => !s.indoors);
  }
  get moving(): boolean {
    for (const s of this.souls.values()) if (s.way.length) return true;
    return false;
  }
  doingOf(who: string): string {
    return this.souls.get(who)?.doing ?? "";
  }

  /** Clear ground near somewhere, not on top of anything or anybody. */
  private stand(yard: Yard, town: Town, near: P, who: string): P {
    const clear = (x: number, y: number) => {
      if (!inside(yard.ring as P[], x, y) || !town.open(x, y)) return false;
      const [a, b] = onRing(yard.ring as P[], x, y);
      if (Math.hypot(a - x, b - y) < 9) return false;
      if (yard.things.some((t) => x > t.x - 2 && x < t.x + SIZE[t.what][0] + 2 && y > t.y - 1 && y < t.y + SIZE[t.what][1] + 3)) return false;
      if (Math.hypot(x - yard.fire[0], y - yard.fire[1]) < 7) return false;
      for (const s of this.souls.values()) if (s.who !== who && !s.indoors && Math.hypot(s.spot[0] - x, s.spot[1] - y) < APART) return false;
      return true;
    };
    for (let r = 0; r < 90; r += 4) {
      const n = Math.max(1, Math.round(r * 0.9)), turn = r * 0.7;
      for (let k = 0; k < n; k++) {
        const a = turn + (k / n) * Math.PI * 2, x = near[0] + Math.cos(a) * r, y = near[1] + Math.sin(a) * r;
        if (clear(x, y)) return [x, y];
      }
    }
    return near;
  }
  private set(town: Town, who: string, doing: string, spot: () => P, indoors: boolean, instant: boolean) {
    const had = this.souls.get(who);
    if (had && had.doing === doing && had.indoors === indoors) return;
    const at = spot(), s: Soul = had ?? { who, x: at[0], y: at[1], walked: 0, left: false, moving: false, tint: this.tint, yours: this.yours, way: [], spot: at, doing, indoors, wait: 2 + this.die.next() * 9 };
    s.doing = doing;
    s.spot = at;
    if (!had || instant || indoors || had.indoors) {
      // up from bed, or in through a door: nobody watches them do it
      if (!had || instant || indoors) [s.x, s.y] = at;
      s.way = had && !instant && !indoors ? town.way([s.x, s.y], at).slice(2) : [];
    } else s.way = town.way([s.x, s.y], at).slice(2);
    s.indoors = indoors;
    this.souls.set(who, s);
  }

  /** Your own people, by their jobs, the hour, and who's on the wall. */
  home(w: World, town: Town, rim: Rim, things: readonly Thing[], instant = false) {
    const h = w.home, yard: Yard = { ...h, things }, hour = hourOf(w.t), siege = w.siege && !w.siege.done ? w.siege : null, bed = !siege && isDark(w.t) && (hour >= 22 || hour < 5), l = athome(w), able = new Set(hands(w).map((p) => p.id));
    const by = (what: Thing["what"], k = 0): P | null => {
      const all = things.filter((t) => t.what === what), t = all[k % Math.max(1, all.length)];
      return t ? [t.x + SIZE[t.what][0] / 2, t.y + SIZE[t.what][1] + 7] : null;
    };
    const round = (i: number): P => [h.fire[0] + Math.cos(i * 2.4) * (13 + i), h.fire[1] + Math.sin(i * 2.4) * (10 + i * 0.7)];
    const here = new Set<string>(), watch = l.filter((p) => p.job === "watch" && able.has(p.id)), door: P = [h.middle[0], h.middle[1] + 6];
    l.forEach((p, i) => {
      here.add(p.id);
      const put = (doing: string, near: P) => this.set(town, p.id, doing, () => this.stand(yard, town, near, p.id), false, instant);
      if (siege) {
        const post = siege.guards[p.id];
        // a quiet evening: nobody's going to bed yet
        if (!post && afterDark(w, p) === "fire" && p.sick < 35 && p.hurt < 60 && ageOf(w, p) >= 1.6) return put("fire", round(i));
        if (!post) return this.set(town, p.id, "in", () => door, true, instant);
        const mates = Object.keys(siege.guards).filter((q) => siege.guards[q] === post).sort(), k = mates.indexOf(p.id);
        return this.set(town, p.id, `post:${post}:${k}:${mates.length}`, () => rim.along(post, k, mates.length, siege.lure === post && k === 0 ? 34 : -6), false, instant);
      }
      const k = watch.indexOf(p);
      if (k >= 0) return this.set(town, p.id, `watch:${k}:${watch.length}`, () => rim.along(null, k, watch.length, -6), false, instant);
      if (p.sick >= 35 || p.hurt >= 60 || bed || ageOf(w, p) < 1.6) return this.set(town, p.id, "in", () => door, true, instant);
      if (isChild(w, p)) return put("play", [h.fire[0] + 26, h.fire[1] - 18]);
      const job = p.job;
      if (job === "grow") return put("grow", by("beds", i) ?? h.fire);
      if (job === "build") {
        const wall = h.works.find((x) => x.what.startsWith("wall:"));
        return put(`build:${h.works[0]?.what ?? ""}`, by("site") ?? (wall ? rim.along(wall.what.slice(5) as (typeof POSTS)[number], i % 3, 3, -12) : (by("wood") ?? h.fire)));
      }
      if (job === "mend") {
        const worst = POSTS.reduce((a, b) => (h.wall[b].health < h.wall[a].health ? b : a));
        return put(`mend:${worst}`, rim.along(worst, i % 3, 3, -12));
      }
      if (job === "make") return put("make", by("stove") ?? by("crates") ?? h.fire);
      if (job === "train") return put("train", [h.middle[0] + 40, h.middle[1] - 6]);
      if (job === "doctor" || job === "study" || job === "teach") return put(job, by("cloth") ?? h.fire);
      // nothing asked of them: some by the fire, the rest wherever they've made themselves at home
      const mine = i % 3 ? null : ([by("tent", i), by("beds", i + 1), by("cloth"), by("tanks", i)][(i / 3) % 4 | 0] ?? null);
      put("rest", mine ?? round(i));
    });
    // and the ones nobody's introduced
    const n = Math.min(12, h.settlers);
    let mate = 0;
    if (siege) for (const post of POSTS) for (let k = 0; k < Math.min(4, siege.mates[post]) && mate < n; k++) {
      const who = `any:${++mate}`;
      here.add(who);
      this.set(town, who, `post:${post}:${k}`, () => rim.spot(post, 31 + k * 7, -7), false, instant);
    }
    for (let k = mate + 1; k <= n; k++) {
      const who = `any:${k}`, spots = [by("tent", k), by("beds", k), by("cloth"), by("crates"), h.fire, by("tanks", k), by("stove"), by("racks", k), by("wood")].filter((s): s is P => !!s);
      here.add(who);
      if (siege && k % 2 && afterDark(w, null) === "fire") this.set(town, who, "fire", () => this.stand(yard, town, round(l.length + k), who), false, instant);
      else if (bed || siege) this.set(town, who, "in", () => door, true, instant);
      else this.set(town, who, "about", () => this.stand(yard, town, spots[k % spots.length], who), false, instant);
    }
    for (const who of this.souls.keys()) if (!here.has(who)) this.souls.delete(who);
  }
  /** Somebody else's: you never learn their names from up here. */
  theirs(c: Camp, g: Grounds, town: Town, things: readonly Thing[], dark: boolean) {
    const yard: Yard = { ...g, things }, n = c.gone ? 0 : Math.min(9, Math.round(c.people / 3)), here = new Set<string>();
    for (let k = 0; k < n; k++) {
      const who = c.temper === "machines" ? `machine:${["porter", "keeper", "lantern", "porter"][k % 4]}:${k}` : `any:${c.id.length * 100 + c.id.charCodeAt(0) * 17 + k}`, t = things[k % Math.max(1, things.length)];
      here.add(who);
      this.set(town, who, dark && k > 2 ? "in" : "about", () => this.stand(yard, town, k < 3 || !t ? [g.fire[0] + Math.cos(k * 2.1) * 14, g.fire[1] + Math.sin(k * 2.1) * 11] : [t.x + SIZE[t.what][0] / 2, t.y + SIZE[t.what][1] + 6], who), dark && k > 2, false);
    }
    for (const who of this.souls.keys()) if (!here.has(who)) this.souls.delete(who);
  }

  /** So many seconds of the screen's time. `idle`: while they've nothing to walk to, now and then one stretches their legs. */
  step(seconds: number, town: Town, idle: boolean): boolean {
    let any = false;
    for (const s of this.souls.values()) {
      if (s.indoors) continue;
      if (!s.way.length) {
        if (s.moving) {
          s.moving = false;
          any = true;
        }
        if (!idle || s.doing.startsWith("post") || (s.wait -= seconds) > 0) continue;
        s.wait = 4 + this.die.next() * 14;
        if (Math.hypot(s.x - s.spot[0], s.y - s.spot[1]) > 3) s.way = [...s.spot];
        else {
          const a = this.die.next() * Math.PI * 2, far = 5 + this.die.next() * (s.doing === "play" ? 26 : 9), x = s.x + Math.cos(a) * far, y = s.y + Math.sin(a) * far * 0.8;
          if (town.open(x, y) && town.straight(s.x, s.y, x, y)) s.way = [x, y];
        }
        continue;
      }
      any = true;
      const far = Math.hypot(s.way[s.way.length - 2] - s.x, s.way[s.way.length - 1] - s.y), to = goAlong(s.x, s.y, s.way, (far > 40 ? HURRY : PACE) * seconds), went = Math.hypot(to.x - s.x, to.y - s.y);
      s.left = to.x < s.x - 0.02 ? true : to.x > s.x + 0.02 ? false : s.left;
      Object.assign(s, { x: to.x, y: to.y, way: to.way, walked: s.walked + went, moving: true });
    }
    return any;
  }
}
