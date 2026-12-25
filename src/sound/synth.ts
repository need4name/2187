// Making sounds out of nothing: a handful of tools that fill a list of numbers, and the numbers are the sound. No
// recordings, so there's nothing to download and nothing that isn't ours. Everything comes out the same every time.
import { makeRng } from "../lineage/rng";

/** Numbers to a second. Enough for wood, breath and glass; half the work of a record. */
export const RATE = 24000;
export type Wave = Float32Array;
export const secs = (s: number): Wave => new Float32Array(Math.max(1, Math.ceil(s * RATE)));

/** Lay one sound over another, some way in. */
export function mix(into: Wave, w: Wave, at = 0, gain = 1): Wave {
  const from = Math.round(at * RATE);
  for (let i = Math.max(0, -from); i < w.length && from + i < into.length; i++) into[from + i] += w[i] * gain;
  return into;
}
/** Up quickly, and away: `fall` is how long it takes to get to a third of what it was. */
export function shape(w: Wave, rise: number, fall: number): Wave {
  const up = Math.max(1, rise * RATE), k = 1 / (fall * RATE);
  for (let i = 0; i < w.length; i++) w[i] *= i < up ? i / up : Math.exp(-(i - up) * k);
  return w;
}
/** Louder and quieter by any rule at all. */
export function swell(w: Wave, f: (t: number, along: number) => number): Wave {
  for (let i = 0; i < w.length; i++) w[i] *= f(i / RATE, i / w.length);
  return w;
}
export function hiss(seconds: number, seed: number): Wave {
  const w = secs(seconds), r = makeRng(seed);
  for (let i = 0; i < w.length; i++) w[i] = r.next() * 2 - 1;
  return w;
}
type Kind = "low" | "high" | "band";
/** Let some of it through: below a pitch, above it, or only round about it. The pitch can move. */
export function pass(w: Wave, kind: Kind, hz: number | ((t: number) => number), q = 0.8): Wave {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  const set = (f: number) => {
    const o = (2 * Math.PI * Math.min(RATE * 0.47, Math.max(15, f))) / RATE, s = Math.sin(o) / (2 * q), c = Math.cos(o), a0 = 1 + s;
    if (kind === "low") [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
    else if (kind === "high") [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
    else [b0, b1, b2] = [s, 0, -s];
    b0 /= a0;
    b1 /= a0;
    b2 /= a0;
    a1 = (-2 * c) / a0;
    a2 = (1 - s) / a0;
  };
  const moves = typeof hz === "function";
  if (!moves) set(hz);
  for (let i = 0; i < w.length; i++) {
    if (moves && i % 32 === 0) set((hz as (t: number) => number)(i / RATE));
    const x = w[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    w[i] = y;
  }
  return w;
}
/** A steady note, or one that slides. */
export function tone(seconds: number, hz: number | ((t: number) => number), of: "round" | "reed" = "round"): Wave {
  const w = secs(seconds);
  let p = 0;
  for (let i = 0; i < w.length; i++) {
    p += (typeof hz === "function" ? hz(i / RATE) : hz) / RATE;
    if (p > 1) p -= Math.floor(p);
    w[i] = of === "round" ? Math.sin(2 * Math.PI * p) : 2 * p - 1;
  }
  return w;
}
/** Several notes that don't belong together, each dying away at its own rate: metal, glass, a bell. */
export function ring(seconds: number, parts: readonly (readonly [hz: number, gain: number, fall: number])[]): Wave {
  const out = secs(seconds);
  for (const [hz, gain, fall] of parts) mix(out, shape(tone(seconds, hz), 0.001, fall), 0, gain);
  return out;
}
/** A string, plucked: a little noise going round and round, losing its edge every time. */
export function pluck(hz: number, seconds: number, o: { bright?: number; dies?: number; seed?: number } = {}): Wave {
  const w = secs(seconds), { bright = 0.5, dies = 0.996, seed = 1 } = o, round = RATE / hz - 0.5, n = Math.floor(round), part = round - n, line = pass(hiss((n + 2) / RATE, seed), "low", 900 + bright * 5200, 0.6), len = line.length, thumb = Math.max(1, Math.floor(n * 0.18));
  // where along the string it's plucked takes some of the notes out of it
  const start = Float32Array.from(line, (v, i) => v - (i >= thumb ? line[i - thumb] : 0));
  line.set(start);
  let at = 0, was = 0;
  for (let i = 0; i < w.length; i++) {
    const a = line[(at + len - n) % len], b = line[(at + len - n - 1) % len], y = a * (1 - part) + b * part, out = ((y + was) / 2) * dies;
    was = y;
    line[at] = out;
    at = (at + 1) % len;
    w[i] = out;
  }
  // and the box it's strung on
  const body = pass(w.slice(), "band", 190, 1.6), deep = pass(w.slice(), "band", 98, 2);
  for (let i = 0; i < w.length; i++) w[i] = w[i] * 0.8 + body[i] * 0.7 + deep[i] * 0.4;
  return pass(w, "high", 48, 0.7);
}
/** Something heavy meeting something flat. */
export const thump = (from: number, to: number, fall: number): Wave => shape(tone(fall * 5, (t) => to + (from - to) * Math.exp(-t / (fall * 0.5))), 0.002, fall);
/** Breath through a throat that isn't being used for talking. `mouth` is how open it is, `rough` how wet. */
export function throat(seconds: number, hz: (t: number) => number, o: { mouth?: number; rough?: number; breath?: number; seed?: number } = {}): Wave {
  const { mouth = 0.4, rough = 0.5, breath = 0.35, seed = 3 } = o, r = makeRng(seed), air = pass(hiss(seconds, seed + 1), "low", 2600);
  let shake = 0, catchy = 1;
  const cords = tone(seconds, (t) => {
    shake += (r.next() - 0.5) * 0.004 - shake * 0.002;
    return hz(t) * (1 + shake * 3);
  }, "reed");
  for (let i = 0; i < cords.length; i++) {
    if (i % 170 === 0) catchy = 1 - rough * r.next() * 0.9;
    cords[i] = cords[i] * catchy * (1 - breath) + air[i] * breath;
  }
  const out = secs(seconds);
  for (const [f, q, g] of [[330 + mouth * 380, 5, 1], [820 + mouth * 420, 7, 0.55], [2300, 6, 0.16]] as const) mix(out, pass(cords.slice(), "band", f, q), 0, g);
  return out;
}
/** Wood that's been in the rain, moving on a hinge: it sticks, and slips, and sticks. */
export function creak(seconds: number, from: number, to: number, seed: number): Wave {
  const w = secs(seconds), r = makeRng(seed);
  let next = 0;
  for (let i = 0; i < w.length; i++) if (i >= next) {
    const along = i / w.length, hz = (from + (to - from) * Math.sin(along * Math.PI)) * (0.85 + r.next() * 0.3);
    w[i] = 1;
    if (i + 1 < w.length) w[i + 1] = -0.7;
    next = i + RATE / hz;
  }
  const out = secs(seconds);
  for (const [f, q, g] of [[620, 9, 1], [1180, 11, 0.6], [2050, 9, 0.3]] as const) mix(out, pass(w.slice(), "band", f, q), 0, g);
  return swell(out, (_, a) => Math.sin(Math.PI * a) ** 0.6);
}
/** Lots of tiny ones: grit, paper, fire, a bag being filled. */
export function grains(seconds: number, each: number, seed: number, grain: (r: () => number) => Wave, thick: (along: number) => number = () => 1): Wave {
  const out = secs(seconds), r = makeRng(seed);
  for (let k = 0; k < each * seconds; k++) {
    const at = r.next();
    if (r.next() < thick(at)) mix(out, grain(() => r.next()), at * seconds, 0.3 + r.next() * 0.7);
  }
  return out;
}
/** As loud as it's meant to be, and no click at either end. */
export function done(w: Wave, loud = 0.8): Wave {
  let most = 1e-9;
  for (const v of w) most = Math.max(most, Math.abs(v));
  const n = Math.min(w.length >> 1, Math.round(RATE * 0.004)), k = loud / most;
  for (let i = 0; i < w.length; i++) w[i] *= k * Math.min(1, i / 24, (w.length - 1 - i) / n);
  return w;
}

/** A sound that can go round and round with no join: its tail is laid over its beginning. */
export function round(w: Wave, over = 0.8): Wave {
  const n = Math.round(over * RATE), out = w.slice(0, w.length - n);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    out[i] = w[i] * Math.sqrt(u) + w[w.length - n + i] * Math.sqrt(1 - u);
  }
  return out;
}
