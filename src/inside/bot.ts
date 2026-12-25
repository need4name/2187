// People getting on with it by themselves, using exactly the choices you'd have: when you leave them to it, and when the
// tests want a few thousand buildings gone through overnight.
import { type World } from "../world/types";
import { N } from "../world/content";
import type { Rng } from "../lineage/rng";
import { gridOf, reach, SHUT, straight, WALL } from "./floor";
import { getOut, give, halt, offersAt, type Offer } from "./offers";
import { busy, canGet, here, lightness, outdoors, personOf, pickTurns, mine, roomIn, standing, strikeOdds, turn } from "./rules";
import { creepOn, lanterns } from "./thief";
import type { Beat, Inside, Mate } from "./types";

export type Manner = "careful" | "careless" | "monkey";
/** Things that make anybody stop and think again. */
export const STOPS: ReadonlySet<Beat["is"]> = new Set(["woke", "after", "seen", "hurt", "bitten", "lost", "arrive", "spotted", "locked", "stuck", "broke", "full", "wary", "bolts", "leads"]);

export class Own {
  private left = new Set<number>();
  private tried = new Map<number, number>();
  constructor(readonly manner: Manner = "careful", readonly rand: Rng | null = null) {}

  /** Give everybody their next orders. */
  think(w: World): void {
    const i = w.inside!, all = mine(i);
    if (i.over || !all.length) return;
    if (i.camp && this.manner === "careful") return this.thieve(w);
    halt(w);
    if (this.manner === "monkey") return this.fiddle(w);
    const careful = this.manner === "careful", after = standing(i).filter((o) => o.is === 3), up = standing(i).filter((o) => o.is === 2 && o.seen && canGet(i, o, all[0].at)), poorly = all.some((m) => personOf(w, m).hurt > (careful ? 45 : 65) || i.bitten.includes(m.who));
    if (after.length) {
      const ours = all.reduce((n, m) => n + strikeOdds(w, personOf(w, m), after[0]), 0), theirs = after.reduce((n, o) => n + (o.kind === "big" ? 2 : 1), 0) + up.length * 0.5;
      if (ours * 1.35 < theirs || this.stood > 40) return this.leave(w, true);
      this.stood++;
      return; // stand together and let them come
    }
    if (i.coming > 0 || i.spotted.length) return this.leave(w, true);
    if (poorly || all.every((m) => roomIn(w, m) < 1.6) || i.turn > 260) return this.leave(w);
    if (up.length) {
      // something's about: keep still until it's settled, or see to it if it's one on its own
      if (up.length > all.length + 1) return this.leave(w, true);
      if (this.wait()) return;
    }
    const next = this.next(w);
    if (next) give(w, next);
    else this.leave(w);
  }
  /** Whether they need telling what to do every single turn: only when there's somebody about who might turn round. */
  watchful(w: World) {
    return !!w.inside?.camp && this.manner === "careful";
  }
  /** Over somebody's wall: the two lightest on their feet go in, and the rest keep out of the light. */
  private thieve(w: World): void {
    const i = w.inside!, all = mine(i), team = all.slice().sort((a, b) => lightness(w, personOf(w, b)) - lightness(w, personOf(w, a))).slice(0, 2);
    if (i.spotted.length || i.turn > 260 || all.some((m) => personOf(w, m).hurt > 45)) return this.leave(w, i.spotted.length > 0);
    // one lock and nobody's yard to cross: they go round the back, if there's anybody with them who could get it open
    if (i.round && !this.rounds && all.every((m) => outdoors(i, m.at) && i.room[m.at] === i.room[i.round!.front])) {
      // but first a look over the wall, till there's somebody to be seen on their round
      if (this.watching++ < 36 && !standing(i).some((o) => o.kind === "guard" && o.is > 0 && o.seen)) return void all.forEach((m) => Object.assign(m, { way: [], job: null, pace: "creep" }));
      this.rounds = 1;
      const there = i.room[i.round.back], rear = i.doors.find((d) => i.room[d.a] === there || i.room[d.b] === there);
      if (rear && (!rear.lock || team.some((m) => pickTurns(w, personOf(w, m), rear)))) {
        for (const m of all) Object.assign(m, { way: [], pace: "walk", job: { do: "round", on: i.round.back, turns: 1 } });
        return;
      }
    }
    const l = lanterns(i), taken = new Set<string>(), steps = new Set<number>(), soon = (m: Mate) => l.lit.findIndex((q, k) => k > 0 && q[m.at] === 1) >>> 0;
    let going = false;
    for (const m of all.slice().sort((a, b) => soon(a) - soon(b))) {
      const done = roomIn(w, m) < 1.5 || this.idle > 30, after = !team.includes(m) || (done && outdoors(i, m.at)) ? "hide" : done ? "out" : "take", next = creepOn(w, m, l, after, taken, this.over, this.idle, steps);
      steps.add(next.way[0] ?? m.at);
      m.pace = "creep";
      m.way = next.way;
      if (!next.job || !m.job || m.job.do !== next.job.do || m.job.on !== next.job.on) m.job = next.job;
      // not going through it after all? Then it's pulled to, before anybody wonders
      const ajar = i.doors.findIndex((d) => d.kept && d.open && !d.gone && (d.a === m.at || d.b === m.at) && next.way[0] !== (d.a === m.at ? d.b : d.a));
      const past = ajar < 0 ? -1 : i.doors[ajar].a === m.at ? i.doors[ajar].b : i.doors[ajar].a;
      if (ajar >= 0 && l.lit[1][m.at] && !l.lit[1][past] && !all.some((q) => q.at === past)) {
        m.way = [past];
        m.job = null;
      } else if (ajar >= 0 && !l.lit[1][m.at] && !all.some((q) => q !== m && q.way.length && (q.at === i.doors[ajar].a || q.at === i.doors[ajar].b))) {
        m.way = [];
        m.job = { do: "shut", on: ajar, turns: 1 };
      }
      // a gate comes open in plain sight of whoever's stood behind it: not till they've turned round
      if (m.job?.do === "pick" && m.job.turns <= 1 && !opensSafely(i, m)) m.job = null;
      if (next.on) taken.add(next.on);
      if (after !== "hide" && next.on && next.on !== "out") {
        going = true;
        // not the same thing for ever
        const n = (this.goesAt.get(next.on) ?? 0) + 1;
        this.goesAt.set(next.on, n);
        if (n > 70) this.over.add(next.on);
      }
    }
    this.idle = going ? 0 : this.idle + 1;
    if (this.idle > 30 && all.every((m) => outdoors(i, m.at))) this.leave(w);
    else if (this.idle > 3 && all.every((m) => outdoors(i, m.at)) && team.every((m) => roomIn(w, m) < 1.5)) this.leave(w);
    else if (this.idle > 80) this.leave(w);
  }
  private rounds = 0;
  private watching = 0;
  private over = new Set<string>();
  private goesAt = new Map<string, number>();
  private idle = 0;
  private waits = 0;
  private stood = 0;
  private wait() {
    this.waits++;
    return this.waits % 9 !== 0;
  }
  private leave(w: World, quick = false) {
    const i = w.inside!, near = standing(i).some((o) => o.seen && o.is < 2 && mine(i).some((m) => straight(i.w, m.at, o.at) < 7)), o = getOut(w, quick ? "run" : this.manner === "careful" && near ? "creep" : "walk");
    if (o) give(w, o);
    else i.over = i.over || !here(i).length;
  }
  private best(l: Offer[], careful: boolean): Offer | null {
    const quiet = l.filter((o) => !o.bad);
    if (careful) return quiet.find((o) => !["grab", "walk", "run", "throw", "ring", "shoot"].includes(o.id)) ?? l.find((o) => o.id === "kick" && !o.told.wakes) ?? null;
    return l.find((o) => o.id === "grab") ?? l.find((o) => o.id === "walk") ?? l.find((o) => !["throw", "ring", "run"].includes(o.id)) ?? null;
  }
  private next(w: World): Offer | null {
    const i = w.inside!, careful = this.manner === "careful", all = mine(i), g = gridOf(i), lead = all[0];
    const { far } = reach(g, [lead.at], (a, b, what) => (what === WALL || (g.solid[b] && b !== lead.at) ? Infinity : what === SHUT ? 4 : outdoors(i, b) && !outdoors(i, a) ? 30 : 1));
    // first anything asleep that they came to deal with
    if (i.clear) for (const o of standing(i).filter((q) => q.seen && !this.left.has(-q.id - 1)).sort((a, b) => straight(i.w, lead.at, a.at) - straight(i.w, lead.at, b.at))) {
      const l = offersAt(w, o.at, null).find((q) => q.id === "strike");
      if (l && this.goes(-o.id - 1)) return l;
      this.left.add(-o.id - 1);
    }
    let best: Offer | null = null, most = 0, at = -1;
    for (const p of i.piles) {
      if (p.much <= 0 || !i.seen[p.at] || this.left.has(p.at)) continue;
      const o = this.best(offersAt(w, p.at, null), careful);
      if (!o) {
        this.left.add(p.at);
        continue;
      }
      const worth = p.key ? 60 : p.implant ? 30 : p.paper ? 14 : Math.min(18, p.much * N.heavy[p.of as "food"]) * (p.of === i.want ? 3 : 1), score = (worth + 1) / (o.told.turns + 5) - o.told.wakes * (careful ? 9 : 1.5) - o.told.stirs * (careful ? 0.4 : 0);
      if (score > most) {
        most = score;
        best = o;
        at = p.at;
      }
    }
    // somewhere nobody's looked
    let look = -1;
    for (let t = 0; t < far.length; t++) if (!i.seen[t] && i.room[t] > 1 && !this.left.has(t)) {
      let d = far[t];
      if (g.solid[t]) continue;
      if (d === Infinity) d = 60;
      if (look < 0 || d < (far[look] === Infinity ? 60 : far[look])) look = t;
    }
    if (best && (most > 0.7 || look < 0)) return this.goes(at) ? best : (this.left.add(at), this.next(w));
    if (look >= 0) {
      const o = this.best(offersAt(w, look, null), careful);
      if (o && this.goes(look)) return o;
      // that whole room's more trouble than it's worth
      for (let t = 0; t < far.length; t++) if (i.room[t] === i.room[look] && !i.seen[t]) this.left.add(t);
      return this.next(w);
    }
    return best;
  }
  /** Not the same thing for ever: a few goes at anything and it's left alone. */
  private goes(k: number) {
    const n = (this.tried.get(k) ?? 0) + 1;
    this.tried.set(k, n);
    return n < 9;
  }
  private fiddle(w: World) {
    const i = w.inside!, r = this.rand!;
    if (r.chance(0.02) || i.turn > 300) return this.leave(w, r.chance(0.5));
    if (r.chance(0.1)) return;
    for (let k = 0; k < 12; k++) {
      const t = r.chance(0.35) && i.piles.length ? r.pick(i.piles).at : r.chance(0.3) && i.others.length ? r.pick(i.others).at : r.int(0, i.w * i.h - 1), l = offersAt(w, t, r.chance(0.4) ? r.pick(mine(i)).who : null, r.chance(0.2) ? r.pick(i.doors) : null);
      if (l.length) return give(w, r.pick(l));
    }
  }
}
/** With that door open, would anybody be looking at whoever's stood at it, for as long as it takes to step out of the way? */
function opensSafely(i: Inside, m: Mate): boolean {
  const d = i.doors[m.job!.on], { lock, open } = d;
  Object.assign(d, { lock: 0, open: true });
  const { lit, door } = lanterns(i, d);
  Object.assign(d, { lock, open });
  if (door[1][m.job!.on] || door[2][m.job!.on]) return false;
  return mine(i).every((q) => !lit[1][q.at] && !lit[2][q.at] && (q !== m || (!lit[3][q.at] && !lit[4][q.at])));
}
/** The whole visit, start to finish. Always ends. */
export function playOut(w: World, own = new Own(), each?: (beats: Beat[]) => void, most = 700): number {
  const i = w.inside!;
  let k = 0;
  own.think(w);
  while (!i.over && k++ < most) {
    const beats = turn(w);
    each?.(beats);
    if (i.over) break;
    if (own.watchful(w) || !busy(i) || beats.some((b) => STOPS.has(b.is))) own.think(w);
  }
  return k;
}
