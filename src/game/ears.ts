// Listens to a game going on: what's just happened that somebody standing there would have heard. It only ever looks;
// nothing in the game depends on it.
import type { Inside } from "../inside/types";
import type { Pace } from "../street/rules";
import { clamp, sum } from "../world/dice";
import { makeRng } from "../lineage/rng";
import { turnHeard, type Cue } from "../tell/heard";
import { POSTS, type Siege, type World } from "../world/types";

/** Seconds between one footfall and the next, and how loud they are. */
const FEET: Record<Pace, [every: number, loud: number]> = { creep: [0.52, 0.2], walk: [0.33, 0.55], run: [0.21, 0.95] };
/** How near one of them has to be, in map units, before it can be told from the rest. */
const EARSHOT = 95;

export class Ears {
  private r = makeRng(2187);
  private foot = 0;
  private breath = 1.5;
  private visit: Inside | null = null;
  private turn = -1;
  private was: { t: number; killed: number; rounds: number; on: number; inside: number; broke: number; hurt: number } | null = null;

  /** Another turn indoors, if there's been one. */
  indoors(w: World): Cue[] {
    const i = w.inside ?? null, out: Cue[] = [];
    if (i !== this.visit) {
      if (this.visit && !w.opening) out.push({ what: "door" });
      else if (i && !i.turn && !i.calm && !w.opening) out.push({ what: "door" });
      this.visit = i;
      this.turn = i?.turn ?? -1;
      return out;
    }
    if (!i || i.turn === this.turn) return out;
    this.turn = i.turn;
    return turnHeard(w, i);
  }
  /** Feet on the road, and whatever's close enough to hear breathing. */
  walking(seconds: number, pace: Pace | null, lead: { x: number; y: number } | null, dead: { x: number; y: number; mood?: string }[]): Cue[] {
    const out: Cue[] = [];
    if (pace) {
      this.foot -= seconds;
      if (this.foot <= 0) {
        const [every, loud] = FEET[pace];
        this.foot = every * (0.9 + this.r.next() * 0.2);
        out.push({ what: "step", loud, pan: this.r.next() * 0.3 - 0.15 });
      }
    }
    this.breath -= seconds;
    if (lead && this.breath <= 0) {
      const l = dead.map((d) => ({ d, far: Math.hypot(d.x - lead.x, d.y - lead.y) })).filter((q) => q.far < EARSHOT).sort((a, b) => a.far - b.far).slice(0, 7);
      this.breath = l.length ? (4.6 - Math.min(3, l.length * 0.45)) * (0.5 + this.r.next()) : 0.8;
      const one = l.length ? this.r.pick(l) : null;
      if (one) out.push({ what: one.d.mood === "after" ? "after" : one.d.mood === "asleep" ? "stirs" : "groan", far: clamp(one.far / EARSHOT, 0, 1), pan: clamp((one.d.x - lead.x) / 60, -0.8, 0.8) });
    }
    return out;
  }
  /** Half an hour at the wall: what's changed since the last one. */
  wall(w: World): Cue[] {
    const s = w.siege, out: Cue[] = [];
    if (!s) {
      this.was = null;
      return out;
    }
    const now = { t: w.t, killed: s.killed, rounds: w.home.stores.rounds, on: sum(POSTS.map((p) => s.on[p])), inside: s.inside, broke: s.broke.length, hurt: s.hurt.length + s.lost.length }, was = this.was;
    this.was = now;
    if (!was || was.t === now.t) return out;
    const side = (p: Siege["from"]) => ({ west: -0.7, east: 0.7, north: 0, south: 0.1, gate: 0.25 })[p], much = (n: number, most: number) => Math.min(most, Math.ceil(n));
    if (now.broke > was.broke) out.push({ what: "broke", pan: side(s.broke[s.broke.length - 1]) });
    for (const b of s.bigs.slice(0, 2)) out.push({ what: "bang", loud: 1.25, wait: 0.15 + this.r.next() * 0.5, pan: side(b.at) });
    for (let k = 0; k < much(Math.max(0, was.rounds - now.rounds), 5); k++) out.push({ what: "shot", loud: 0.7, wait: 0.12 + k * 0.17 + this.r.next() * 0.09, pan: side(s.from) * 0.8 });
    if (now.on > 0) for (const p of POSTS) if (s.on[p] > 0) for (let k = 0; k < much(s.on[p] / 5, 2); k++) out.push({ what: "bang", loud: 0.5 + Math.min(0.5, s.on[p] / 16), wait: this.r.next() * 0.9, pan: side(p), far: 0.2 });
    for (let k = 0; k < much((now.killed - was.killed) / 2, 3); k++) out.push({ what: "down", loud: 0.7, wait: 0.2 + this.r.next() * 0.8, pan: this.r.next() - 0.5, far: 0.3 });
    if (now.inside > 0) out.push({ what: "after", wait: this.r.next() * 0.5, pan: this.r.next() - 0.5 });
    if (now.hurt > was.hurt) out.push({ what: "hurt", wait: 0.3 });
    return out.slice(0, 9);
  }
}
