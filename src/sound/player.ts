// Plays what there is to hear. It keeps quiet until something's been touched, because that's the rule on a phone; it
// stops when the page is out of sight; and it never talks over anybody's own music.
import { makeRng } from "../lineage/rng";
import type { Air, Cue } from "../tell/heard";
import { bed, BEDS, noteHz, SOUNDS, string, wave } from "./sounds";
import { RATE, type Wave } from "./synth";
import { TUNES, type Tune } from "./tunes";

const KEY = "2187.quiet";
const MOST = 22; // sounds at once: more than that is only mud, and a phone has other things to do
/** Seconds between one tune and the next, at the least and at the most. */
const GAP: [number, number] = [38, 110];
const AHEAD = 0.6;
/** All of it; the air of a place against everything that happens in it; and the guitar. */
const ALL = 1.5, AIR = 0.24, GUITAR = 0.78;

interface Bed {
  gain: GainNode;
  is: AudioBufferSourceNode;
  at: number;
}
/** Every so often, while there's any of it about: how loud, and how many seconds apart. */
const NOW_AND_THEN: { what: string; of: (a: Air) => number; every: [number, number] }[] = [
  { what: "bird", of: (a) => a.birds, every: [1.2, 6] },
  { what: "rook", of: (a) => a.rooks, every: [6, 24] },
  { what: "gull", of: (a) => a.gulls, every: [7, 26] },
  { what: "owl", of: (a) => a.owls * 0.8, every: [16, 50] },
  { what: "hammer", of: (a) => a.work, every: [3, 9] },
  { what: "groan", of: (a) => a.dead, every: [1.6, 7] },
  { what: "settle", of: (a) => (a.at === "indoors" && !a.birds ? 0.7 : 0), every: [7, 22] },
  { what: "drip", of: (a) => (a.at === "indoors" && !a.birds ? 0.6 : 0), every: [5, 17] },
];

export class Player {
  private ctx: AudioContext | null = null;
  private all!: GainNode;
  private near!: GainNode;
  private hall!: ConvolverNode;
  private music!: GainNode;
  private beds = new Map<string, Bed>();
  private kept = new Map<Wave, AudioBuffer>();
  private last = new Map<string, number>();
  private going = 0;
  private air: Air | null = null;
  private due = new Map<string, number>();
  private timer = 0;
  private r = makeRng((Date.now() & 0xffffff) | 1);
  private playing: { tune: Tune; name: string; from: number; next: number; missed: Set<number> } | null = null;
  private restTill = 0;
  private stops: (() => void)[] = [];
  /** switched off by hand, and remembered */
  quiet = false;

  constructor() {
    try {
      this.quiet = localStorage.getItem(KEY) === "1";
    } catch {
      // nowhere to remember it: on, then
    }
    const wake = () => this.wake(), seen = () => (document.hidden ? void this.ctx?.suspend().catch(() => {}) : this.wake());
    for (const e of ["pointerup", "touchend", "click", "keydown"] as const) {
      window.addEventListener(e, wake, { passive: true, capture: true });
      this.stops.push(() => window.removeEventListener(e, wake, { capture: true }));
    }
    document.addEventListener("visibilitychange", seen);
    this.stops.push(() => document.removeEventListener("visibilitychange", seen));
  }
  close() {
    for (const s of this.stops) s();
    clearInterval(this.timer);
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
  /** On or off, by hand. */
  flip(): boolean {
    this.quiet = !this.quiet;
    try {
      localStorage.setItem(KEY, this.quiet ? "1" : "0");
    } catch {
      // it'll have to be said again next time
    }
    if (this.ctx) this.all.gain.setTargetAtTime(this.quiet ? 0 : ALL, this.ctx.currentTime, 0.08);
    if (!this.quiet) this.wake();
    return this.quiet;
  }

  /** Something's been touched: from now on it's allowed to make a noise. */
  private wake() {
    if (this.quiet || document.hidden) return;
    if (!this.ctx) {
      const Made = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Made) return;
      // underneath whatever they've already got on, and the switch on the side of the phone still means what it says
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      const c = (this.ctx = new Made({ latencyHint: "interactive" })), squash = c.createDynamicsCompressor();
      squash.threshold.value = -14;
      squash.ratio.value = 5;
      this.all = c.createGain();
      this.all.gain.value = 0;
      this.all.gain.setTargetAtTime(ALL, c.currentTime, 0.4);
      this.all.connect(squash).connect(c.destination);
      this.near = c.createGain();
      this.near.connect(this.all);
      this.hall = c.createConvolver();
      this.hall.normalize = true;
      this.hall.buffer = this.walls(1.5);
      const wet = c.createGain();
      wet.gain.value = 0.55;
      this.hall.connect(wet).connect(this.all);
      this.music = c.createGain();
      this.music.gain.value = 1;
      this.music.connect(this.all);
      this.restTill = c.currentTime + 2.5;
      this.timer = window.setInterval(() => this.tick(), 250);
      if (this.air) this.hear(this.air);
    }
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
  }
  /** What a room does to a sound, from nothing but noise that dies away. */
  private walls(long: number): AudioBuffer {
    // unlike everything else, this has to be made at whatever rate the phone's running at
    const c = this.ctx!, rate = c.sampleRate, n = Math.round(long * rate), b = c.createBuffer(2, n, rate), r = makeRng(41), dull = 1 - Math.exp((-2 * Math.PI * 1900) / rate);
    for (const ch of [0, 1]) {
      const d = b.getChannelData(ch);
      let soft = 0;
      for (let i = 0; i < n; i++) {
        soft += ((r.next() * 2 - 1) * Math.exp(-i / (0.24 * rate)) - soft) * dull;
        d[i] = soft;
      }
    }
    return b;
  }
  private buffer(w: Wave): AudioBuffer {
    let b = this.kept.get(w);
    if (!b) {
      b = this.ctx!.createBuffer(1, w.length, RATE);
      b.getChannelData(0).set(w);
      this.kept.set(w, b);
    }
    return b;
  }

  // ---------------------------------------------------------------------------------------------- one thing at a time
  cue({ what, loud = 1, pan = 0, far = 0, wait = 0 }: Cue) {
    const c = this.ctx, s = SOUNDS[what];
    if (!c || c.state !== "running" || this.quiet || !s || this.going >= MOST) return;
    // never the same one twice running
    let k = Math.floor(this.r.next() * s.many);
    if (s.many > 1 && this.last.get(what) === k) k = (k + 1) % s.many;
    this.last.set(what, k);
    const machine = what === "eye" || what === "stop" || what === "servo", is = c.createBufferSource(), g = c.createGain(), at = c.currentTime + wait;
    is.buffer = this.buffer(wave(what, k));
    if (!machine) is.playbackRate.value = 0.95 + this.r.next() * 0.1;
    g.gain.value = s.loud * loud * (1 - far * 0.75) * (machine ? 1 : 0.88 + this.r.next() * 0.24);
    let out: AudioNode = is.connect(g);
    if (far > 0.12) {
      const dull = c.createBiquadFilter();
      dull.type = "lowpass";
      dull.frequency.value = 5200 * (1 - far) ** 1.6 + 420;
      out = out.connect(dull);
    }
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      out = out.connect(p);
    }
    out.connect(this.near);
    // out of doors there's nothing for it to come back off but the houses
    const echo = c.createGain();
    echo.gain.value = (this.air?.at === "indoors" ? 0.5 : 0.18) * (0.6 + far * 0.8);
    out.connect(echo).connect(this.hall);
    this.going++;
    is.onended = () => {
      this.going--;
      is.disconnect();
      echo.disconnect();
      out.disconnect();
    };
    is.start(at);
  }
  /** A press on the interface. */
  press(act: string) {
    if (act === "sun" || act === "plan:send" || act === "siege:go" || act === "in:later" || act.startsWith("begin:first") || act.startsWith("begin:later")) this.cue({ what: "sun" });
    else if (act.startsWith("open:") || act === "back" || act === "shut" || act.startsWith("begin:page") || act === "home") this.cue({ what: "page" });
    else if (act.startsWith("answer:") || act.startsWith("in:say") || act.startsWith("inside:")) this.cue({ what: "card" });
    else this.cue({ what: "tap" });
  }

  // ---------------------------------------------------------------------------------------------- the air
  hear(a: Air) {
    this.air = a;
    const c = this.ctx;
    if (!c) return;
    const quick = AIR * (a.fast ? 0.12 : 1), indoors = a.at === "indoors", to: Record<string, number> = {
      wind: (0.1 + a.wind * 0.5) * (indoors ? 0.25 : 1), rain: indoors ? 0 : a.rain * 0.75, roof: indoors ? a.rain * 0.8 : 0, fire: a.fire * 0.4, crickets: a.crickets * 0.1,
      crowd: Math.max(0, a.dead - 0.12) * 0.75, sea: a.sea * 0.5, room: indoors ? 0.5 : 0, hum: a.hum * 0.16,
    };
    for (const [k, v] of Object.entries(to)) this.level(k, v * quick);
    const want = this.wanted();
    if (this.playing && this.playing.name !== want) this.hush();
  }
  private level(what: string, v: number) {
    const c = this.ctx!, b = this.beds.get(what);
    if (b) {
      if (Math.abs(b.at - v) < 0.0015) return;
      b.at = v;
      return void b.gain.gain.setTargetAtTime(v, c.currentTime, 1.1);
    }
    if (v < 0.003 || !BEDS[what]) return;
    const g = c.createGain(), is = c.createBufferSource();
    g.gain.value = 0;
    is.loop = true;
    this.beds.set(what, { gain: g, is, at: v });
    // each of these takes a moment to make, and there's no hurry
    setTimeout(() => {
      if (this.ctx !== c) return;
      is.buffer = this.buffer(bed(what));
      is.connect(g).connect(this.all);
      is.start(0, this.r.next() * is.buffer.duration);
      g.gain.setTargetAtTime(this.beds.get(what)!.at, c.currentTime, 1.4);
    }, 60 + this.beds.size * 140);
  }
  private tick() {
    const c = this.ctx, a = this.air;
    if (!c || c.state !== "running" || this.quiet || !a) return;
    const now = c.currentTime;
    if (!a.fast)
      for (const { what, of, every } of NOW_AND_THEN) {
        const much = of(a), at = this.due.get(what);
        if (much < 0.06) {
          this.due.delete(what);
          continue;
        }
        const gap = () => (every[1] + (every[0] - every[1]) * much) * (0.5 + this.r.next());
        if (at === undefined) this.due.set(what, now + gap() * this.r.next());
        else if (now >= at) {
          this.due.set(what, now + gap());
          this.cue({ what, loud: 0.45 + much * 0.55, pan: this.r.next() * 1.5 - 0.75, far: 0.25 + this.r.next() * 0.6 });
        }
      }
    this.tunes(now, a);
  }

  // ---------------------------------------------------------------------------------------------- the music
  private wanted(): string | null {
    return this.air?.tune ?? null;
  }
  private hush() {
    if (!this.playing || !this.ctx) return;
    this.playing = null;
    const c = this.ctx, was = this.music;
    was.gain.setTargetAtTime(0, c.currentTime, 0.5);
    setTimeout(() => was.disconnect(), 4000);
    this.music = c.createGain();
    this.music.connect(this.all);
    this.restTill = c.currentTime + 8 + this.r.next() * 14;
  }
  private tunes(now: number, a: Air) {
    const want = this.wanted();
    if (!this.playing) {
      if (!want || now < this.restTill || !TUNES[want]) return;
      const tune = TUNES[want], missed = new Set<number>();
      // as more of the other gets in, there's more that the first one leaves out
      tune.notes.forEach((n, i) => {
        if (!n.low && this.r.next() < Math.max(0, a.other - 0.2) * 0.8) missed.add(i);
      });
      this.playing = { tune, name: want, from: now + 0.3, next: 0, missed };
    }
    const p = this.playing;
    for (; p.next < p.tune.notes.length && p.from + p.tune.notes[p.next].at < now + AHEAD; p.next++) {
      const n = p.tune.notes[p.next], at = p.from + n.at, bar = Math.round(n.at / p.tune.half) % p.tune.bar === 0;
      if (!p.missed.has(p.next)) this.pluck(n.n, Math.max(now, at + (this.r.next() - 0.5) * 0.034 + (n.low ? 0 : 0.012)), p.tune.loud * (n.low ? 0.62 : 0.95) * (bar ? 1.1 : 0.92) * (0.85 + this.r.next() * 0.3));
      if (!n.low && a.other > 0.05) this.exact(n.n + 12, Math.max(now, at), p.tune.half * 1.9, 0.055 * a.other);
    }
    if (now > p.from + p.tune.long + 3) {
      this.playing = null;
      this.restTill = now + GAP[0] + this.r.next() * (GAP[1] - GAP[0]);
    }
  }
  private pluck(n: number, at: number, loud: number) {
    const c = this.ctx!, { wave: w, from } = string(n), is = c.createBufferSource(), g = c.createGain(), echo = c.createGain();
    is.buffer = this.buffer(w);
    is.playbackRate.value = noteHz(n) / noteHz(from);
    is.detune && (is.detune.value = (this.r.next() - 0.5) * 9);
    g.gain.value = loud * GUITAR;
    echo.gain.value = 0.5;
    is.connect(g).connect(this.music);
    g.connect(echo).connect(this.hall);
    is.onended = () => {
      is.disconnect();
      g.disconnect();
      echo.disconnect();
    };
    is.start(at);
  }
  /** The same note, and nobody's fingers. */
  private exact(n: number, at: number, long: number, loud: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = noteHz(n);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + 0.02);
    g.gain.setValueAtTime(loud, at + long - 0.05);
    g.gain.linearRampToValueAtTime(0, at + long);
    o.connect(g).connect(this.music);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    o.start(at);
    o.stop(at + long + 0.05);
  }
}
