// Every sound there is, each made by hand out of the tools in synth.ts. What people make is wood, cloth, wire and breath,
// and never quite the same twice. What machines make is one clean note, and always the same. Where there are a few of
// something they're numbered, and one's picked each time.
import { creak, done, grains, hiss, mix, pass, pluck, RATE, ring, round, secs, shape, swell, throat, thump, tone, type Wave } from "./synth";

const click = (hz: number, fall: number, seed: number) => shape(pass(hiss(fall * 6, seed), "band", hz, 2.4), 0.0008, fall);
const cloth = (seconds: number, seed: number, hz = 2600) => swell(pass(hiss(seconds, seed), "band", hz, 0.7), (_, a) => Math.sin(Math.PI * a) ** 1.4);
const over = (seconds: number, ...l: [w: Wave, at: number, gain: number][]) => l.reduce((out, [w, at, gain]) => mix(out, w, at, gain), secs(seconds));

/** Notes, from the number of steps above the low D of a guitar. */
export const noteHz = (n: number) => 73.42 * 2 ** (n / 12);

type Maker = (seed: number) => Wave;
/** How many there are, how loud against the rest, and how it's made. */
export const SOUNDS: Record<string, { many: number; loud: number; make: Maker }> = {
  // ---- your own hands
  tap: { many: 3, loud: 0.16, make: (s) => over(0.09, [click(1500 + s * 160, 0.006, s), 0, 1], [thump(330, 240, 0.014), 0, 0.5]) },
  card: { many: 2, loud: 0.13, make: (s) => over(0.24, [cloth(0.15, s + 4, 4200), 0, 1], [click(2300, 0.005, s), 0.15, 0.8], [thump(260, 180, 0.012), 0.15, 0.4]) },
  page: { many: 2, loud: 0.14, make: (s) => over(0.3, [cloth(0.13, s + 9, 5200), 0, 0.8], [cloth(0.17, s + 11, 3400), 0.08, 1]) },
  // the string the day hangs on, given a pull
  sun: { many: 2, loud: 0.34, make: (s) => over(2.6, ...[0, 7, 12, 16].map((n, k): [Wave, number, number] => [pluck(noteHz(n + 12), 2.5, { bright: 0.35, seed: s * 7 + k }), k * 0.045, 1 - k * 0.12])) },
  off: { many: 1, loud: 0.12, make: () => over(0.2, [thump(170, 120, 0.03), 0, 1], [click(700, 0.01, 3), 0, 0.5]) },
  // a tongue against the teeth, twice
  tut: { many: 2, loud: 0.26, make: (s) => over(0.34, ...[0, 0.17].map((at, k): [Wave, number, number] => [mix(click(2150 + s * 120 - k * 160, 0.007, s + k * 5), click(1050, 0.01, s + 9), 0, 0.4), at, 1 - k * 0.15])) },
  // a thumb on a radio, and somebody breathing in
  call: { many: 2, loud: 0.3, make: (s) => over(0.62, [click(1900, 0.004, s), 0, 1], [swell(pass(hiss(0.4, s + 3), "band", 1900, 1.2), (t) => (t < 0.05 ? t * 20 : 1) * (0.75 + 0.25 * Math.sin(t * 90))), 0.02, 0.75], [click(1500, 0.005, s + 1), 0.42, 0.9]) },
  // ---- wood and iron
  gate: { many: 2, loud: 0.36, make: (s) => over(1.5, [creak(1, 26, 62, s), 0, 1], [thump(120, 62, 0.07), 1.02, 0.9], [ring(0.3, [[910, 0.3, 0.05], [1430, 0.2, 0.04]]), 1.03, 0.3]) },
  door: { many: 3, loud: 0.2, make: (s) => over(0.6, [ring(0.12, [[1240, 0.4, 0.02], [2210, 0.2, 0.012]]), 0, 0.5], [creak(0.42, 40, 85, s + 5), 0.06, 1]) },
  shut: { many: 2, loud: 0.24, make: (s) => over(0.4, [thump(140, 74, 0.05), 0, 1], [click(520, 0.02, s), 0, 0.7]) },
  pick: { many: 3, loud: 0.1, make: (s) => over(0.36, ...[0, 0.11, 0.19 + s * 0.02].map((at, k): [Wave, number, number] => [ring(0.1, [[3100 + s * 90 + k * 210, 0.6, 0.012], [4720 + k * 130, 0.4, 0.008]]), at, 1 - k * 0.2])) },
  kick: { many: 2, loud: 0.62, make: (s) => over(0.6, [thump(130, 50, 0.08), 0, 1], [shape(pass(hiss(0.2, s), "band", 760, 1.2), 0.001, 0.03), 0, 0.9], [ring(0.3, [[640, 0.3, 0.05]]), 0.02, 0.3]) },
  drill: { many: 2, loud: 0.42, make: (s) => swell(over(0.75, [pass(tone(0.75, (t) => 210 + 40 * Math.sin(t * 9 + s), "reed"), "band", 1500, 1), 0, 1], [pass(hiss(0.75, s), "band", 3200, 1.4), 0, 0.7]), (_, a) => Math.min(1, a * 9, (1 - a) * 9)) },
  bang: { many: 3, loud: 0.4, make: (s) => over(0.62, [thump(126 + s * 6, 66, 0.055), 0, 1], [shape(pass(hiss(0.25, s), "band", 420, 1.6), 0.001, 0.05), 0, 0.6], [thump(118, 62, 0.05), 0.2 + s * 0.03, 0.7], [creak(0.2, 70, 40, s), 0.24, 0.12]) },
  broke: { many: 2, loud: 0.62, make: (s) => over(1, [thump(120, 44, 0.12), 0, 1], [grains(0.55, 60, s, (r) => click(500 + r() * 1700, 0.004 + r() * 0.012, Math.floor(r() * 99)), (a) => 1 - a), 0, 1.3], [thump(90, 50, 0.07), 0.34, 0.6]) },
  glass: { many: 2, loud: 0.42, make: (s) => over(1, [shape(pass(hiss(0.3, s), "high", 3600), 0.001, 0.03), 0, 0.9], [grains(0.8, 46, s + 2, (r) => ring(0.16, [[3400 + r() * 5200, 0.6, 0.012 + r() * 0.03], [5200 + r() * 5000, 0.3, 0.01]]), (a) => (1 - a) ** 2), 0, 0.9]) },
  tin: { many: 2, loud: 0.34, make: (s) => over(0.95, ...[0, 0.17, 0.29, 0.37, 0.43].map((at, k): [Wave, number, number] => [ring(0.4, [[880 + k * 24, 0.5, 0.05], [1430 + s * 20, 0.4, 0.04], [2380, 0.35, 0.03], [3620, 0.2, 0.018]]), at, 0.8 ** k])) },
  bag: { many: 3, loud: 0.12, make: (s) => over(0.4, [grains(0.36, 90, s, (r) => cloth(0.03 + r() * 0.03, Math.floor(r() * 999), 1800 + r() * 2600), (a) => Math.sin(Math.PI * a)), 0, 1]) },
  // ---- feet
  step: { many: 5, loud: 0.3, make: (s) => over(0.16, [thump(104 + s * 5, 66, 0.018), 0, 1], [shape(pass(hiss(0.08, s), "band", 900 + s * 120, 0.8), 0.004, 0.016), 0.004, 0.5]) },
  // ---- what goes wrong
  blow: { many: 3, loud: 0.42, make: (s) => over(0.36, [cloth(0.09, s + 3, 900), 0, 0.35], [thump(150, 62, 0.045), 0.07, 1], [shape(pass(hiss(0.12, s), "low", 1100), 0.001, 0.022), 0.07, 0.8]) },
  miss: { many: 2, loud: 0.17, make: (s) => swell(pass(hiss(0.24, s), "band", (t) => 480 + 1500 * Math.sin(Math.min(1, t / 0.24) * Math.PI), 1.6), (_, a) => Math.sin(Math.PI * a) ** 2) },
  hurt: { many: 3, loud: 0.4, make: (s) => over(0.5, [thump(140, 60, 0.05), 0, 1], [shape(throat(0.32, (t) => 170 + s * 14 - t * 190, { mouth: 0.6, rough: 0.25, breath: 0.35, seed: s }), 0.012, 0.09), 0.05, 0.9]) },
  bitten: { many: 2, loud: 0.42, make: (s) => over(0.8, [grains(0.2, 120, s, (r) => click(700 + r() * 1500, 0.005, Math.floor(r() * 99))), 0, 0.9], [swell(pass(hiss(0.45, s + 4), "band", (t) => 1100 + t * 1700, 1.4), (_, a) => a * (1 - a) * 4), 0.16, 0.7]) },
  down: { many: 2, loud: 0.34, make: (s) => over(0.7, [thump(110, 50, 0.07), 0, 1], [cloth(0.2, s, 1100), 0.02, 0.4], [thump(92, 48, 0.05), 0.19, 0.6]) },
  shot: { many: 2, loud: 0.95, make: (s) => over(1.5, [shape(pass(hiss(1.4, s), "low", (t) => 300 + 7600 * Math.exp(-t / 0.05)), 0.0006, 0.1), 0, 1], [thump(130, 40, 0.09), 0, 1.1], [shape(pass(hiss(1.4, s + 2), "band", 480, 0.7), 0.05, 0.36), 0.03, 0.35]) },
  whistle: { many: 2, loud: 0.3, make: (s) => over(0.8, [swell(tone(0.28, (t) => 1500 + 900 * Math.min(1, t * 9) + s * 60), (_, a) => Math.sin(Math.PI * a) ** 0.5), 0, 1], [swell(tone(0.36, (t) => 2350 - 800 * Math.min(1, t * 5)), (_, a) => Math.sin(Math.PI * a) ** 0.5), 0.32, 1], [swell(pass(hiss(0.7, s), "band", 2100, 1.5), (_, a) => Math.sin(Math.PI * a)), 0, 0.12]) },
  cough: { many: 2, loud: 0.3, make: (s) => over(0.9, ...[0, 0.3].map((at, k): [Wave, number, number] => [shape(throat(0.24, (t) => 210 - t * 260 + s * 12, { mouth: 0.8, rough: 0.6, breath: 0.75, seed: s + k * 3 }), 0.008, 0.07), at, 1 - k * 0.3])) },
  // ---- them
  stirs: { many: 3, loud: 0.13, make: (s) => swell(throat(1, (t) => 70 + s * 5 + 9 * Math.sin(t * 3), { mouth: 0.15, rough: 0.5, breath: 0.6, seed: s }), (_, a) => Math.sin(Math.PI * a) ** 1.4) },
  groan: { many: 6, loud: 0.26, make: (s) => { const long = 1.2 + (s % 3) * 0.45; return swell(throat(long, (t) => 66 + (s * 13) % 34 + 16 * Math.sin((t / long) * Math.PI) - t * 6, { mouth: 0.25 + (s % 4) * 0.13, rough: 0.55, breath: 0.4, seed: s * 5 }), (_, a) => Math.sin(Math.PI * a ** 0.7) ** 1.2); } },
  woke: { many: 3, loud: 0.3, make: (s) => swell(throat(0.95, (t) => 78 + s * 6 + 62 * t, { mouth: 0.4, rough: 0.65, breath: 0.4, seed: s + 20 }), (_, a) => Math.min(1, a * 4) * (1 - a) ** 0.7) },
  after: { many: 3, loud: 0.42, make: (s) => swell(throat(0.7, (t) => 120 + s * 9 + 70 * Math.sin(t * 5), { mouth: 0.75, rough: 0.95, breath: 0.45, seed: s + 30 }), (_, a) => Math.min(1, a * 9) * (1 - a) ** 0.8) },
  // ---- the town
  bell: { many: 1, loud: 0.5, make: () => over(5, [ring(5, [[164, 0.5, 1.7], [327, 1, 1.3], [392, 0.55, 0.9], [491, 0.4, 0.8], [655, 0.55, 0.6], [898, 0.25, 0.4], [1340, 0.2, 0.22], [2010, 0.12, 0.1]]), 0, 1], [click(900, 0.01, 2), 0, 0.4]) },
  horn: { many: 1, loud: 0.3, make: () => swell(pass(over(1.4, [tone(1.4, 372, "reed"), 0, 1], [tone(1.4, 441, "reed"), 0, 0.9]), "low", 1500, 1.2), (t, a) => Math.min(1, t * 30, (1 - a) * 20)) },
  bird: { many: 6, loud: 0.09, make: (s) => { const out = secs(0.9), n = 2 + (s % 4); for (let k = 0; k < n; k++) mix(out, swell(tone(0.09 + (s % 3) * 0.03, (t) => 3100 + (s % 5) * 340 + (k % 2 ? 900 : -500) * Math.sin(t * (28 + s * 3))), (_, a) => Math.sin(Math.PI * a) ** 1.5), k * (0.13 + (s % 2) * 0.05), 1 - k * 0.12); return out; } },
  rook: { many: 3, loud: 0.12, make: (s) => over(1.2, ...Array.from({ length: 2 + (s % 2) }, (_, k): [Wave, number, number] => [swell(throat(0.24, (t) => 430 - t * 420, { mouth: 1, rough: 0.9, breath: 0.4, seed: s + k }), (_, a) => Math.sin(Math.PI * a) ** 0.8), k * 0.36, 1 - k * 0.15])) },
  gull: { many: 3, loud: 0.12, make: (s) => over(1.7, ...Array.from({ length: 2 + (s % 3) }, (_, k): [Wave, number, number] => [swell(pass(tone(0.36, (t) => 1150 + s * 60 + 620 * Math.sin(Math.min(1, t * 3.4) * Math.PI) ** 0.7 - t * 300, "reed"), "band", 1900, 1.4), (_, a) => Math.sin(Math.PI * a) ** 0.7), k * 0.33, 1 - k * 0.14])) },
  owl: { many: 2, loud: 0.13, make: (s) => over(2.6, ...([[0, 0.5], [0.95, 0.12], [1.15, 0.9]] as const).map(([at, long]): [Wave, number, number] => [swell(tone(long, (t) => 392 - s * 12 + 9 * Math.sin(t * 38)), (_, a) => Math.sin(Math.PI * a) ** 0.7), at, 1])) },
  hammer: { many: 3, loud: 0.12, make: (s) => over(1.7, ...Array.from({ length: 3 + (s % 2) }, (_, k): [Wave, number, number] => [over(0.16, [thump(210, 150, 0.018), 0, 0.7], [click(1250 + s * 90, 0.006, s + k), 0, 1], [ring(0.1, [[2650, 0.5, 0.02]]), 0, 0.35]), k * 0.36 + (k % 2) * 0.03, 0.7 + (k % 3) * 0.15])) },
  crackle: { many: 4, loud: 0.09, make: (s) => grains(1.6, 13, s, (r) => click(900 + r() * 2800, 0.0015 + r() * 0.004, Math.floor(r() * 99))) },
  drip: { many: 3, loud: 0.08, make: (s) => over(0.4, [shape(tone(0.3, (t) => 900 + s * 130 + 900 * Math.min(1, t * 22)), 0.002, 0.035), 0, 1], [shape(tone(0.2, 2100 + s * 90), 0.002, 0.018), 0.045, 0.3]) },
  creak: { many: 2, loud: 0.26, make: (s) => over(0.9, [creak(0.7, 34, 58, s + 60), 0, 1], [thump(120, 66, 0.05), 0.66, 0.6]) },
  settle: { many: 3, loud: 0.09, make: (s) => creak(0.7, 18 + s * 3, 34, s + 40) },
  // ---- machines: one clean note, the same every time
  eye: { many: 1, loud: 0.12, make: () => over(0.3, [swell(tone(0.07, 1318.5), (_, a) => Math.sin(Math.PI * a) ** 0.5), 0, 1], [swell(tone(0.09, 1760), (_, a) => Math.sin(Math.PI * a) ** 0.5), 0.125, 1]) },
  stop: { many: 1, loud: 0.34, make: () => swell(over(1.1, [tone(1.1, 1318.5), 0, 1], [tone(1.1, 988), 0, 0.5]), (t) => (Math.floor(t * 32) % 2 && t < 0.5 ? 0 : 1) * Math.max(0, 1 - t / 1.08)) },
  servo: { many: 1, loud: 0.1, make: () => swell(tone(0.32, (t) => 520 + 260 * Math.min(1, t * 6)), (_, a) => Math.min(1, a * 20, (1 - a) * 20)) },
};
/** Made once, and kept: the same numbers every time for the same name. */
const made = new Map<string, Wave>();
export function wave(what: string, which = 0): Wave {
  const s = SOUNDS[what], k = which % s.many, key = `${what}/${k}`;
  let w = made.get(key);
  if (!w) made.set(key, (w = done(s.make(k + 1), 0.85)));
  return w;
}
/** One string, at a note that's near enough for the player to bend the rest of the way. */
export const STRINGS = [0, 5, 10, 14, 19, 24, 29, 34, 39];
export function string(n: number): { wave: Wave; from: number } {
  const from = STRINGS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)), key = `string/${from}`;
  let w = made.get(key);
  if (!w) made.set(key, (w = done(pluck(noteHz(from), 3.4 - from * 0.035, { bright: 0.42, dies: 0.9972 - from * 0.00006, seed: from + 3 }), 0.8)));
  return { wave: w, from };
}

/** What goes on in the background, round and round: the air of a place. */
export const BEDS: Record<string, () => Wave> = {
  wind: () => round(swell(pass(hiss(9, 11), "band", (t) => 300 + 150 * Math.sin((t / 9) * 2 * Math.PI) + 60 * Math.sin((t / 9) * 6 * Math.PI), 0.8), (_, a) => 0.62 + 0.28 * Math.sin(a * 2 * Math.PI) + 0.1 * Math.sin(a * 10 * Math.PI)), 1.4),
  rain: () => round(mix(pass(pass(hiss(6, 13), "high", 900), "low", 6200), grains(6, 150, 14, (r) => shape(tone(0.02, 1500 + r() * 2600), 0.0005, 0.003 + r() * 0.004)), 0, 0.35), 1),
  roof: () => round(mix(pass(hiss(6, 15), "low", 700, 0.7), grains(6, 60, 16, (r) => thump(260 + r() * 160, 190, 0.008 + r() * 0.008)), 0, 0.5), 1),
  fire: () => round(mix(swell(pass(hiss(7, 17), "low", 260, 0.8), (t) => 0.75 + 0.25 * Math.sin(t * 7) * Math.sin(t * 2.3)), grains(7, 9, 18, (r) => click(900 + r() * 2900, 0.0015 + r() * 0.004, Math.floor(r() * 99))), 0, 0.8), 1),
  // warm nights: a few of them, each with its own idea of the beat
  crickets: () => {
    const out = secs(8);
    for (const [hz, every, long, g] of [[4310, 0.62, 0.16, 1], [4720, 0.79, 0.2, 0.7], [3980, 0.53, 0.12, 0.5]] as const) for (let t = 0.1; t < 7.6; t += every) mix(out, swell(tone(long, hz), (s, a) => Math.sin(Math.PI * a) * (0.5 + 0.5 * Math.sin(s * 2 * Math.PI * 46))), t, g);
    return round(out, 0.6);
  },
  // a lot of them, a long way off: no one of them can be made out
  crowd: () => {
    const out = secs(12);
    for (let k = 0; k < 26; k++) mix(out, wave("groan", k), ((k * 7.3) % 11) * 0.95, 0.35 + ((k * 37) % 10) / 16);
    return round(pass(out, "low", 760, 0.7), 1.5);
  },
  sea: () => round(swell(pass(hiss(11, 21), "low", (t) => 420 + 420 * Math.max(0, Math.sin((t / 5.5) * 2 * Math.PI)), 0.7), (t) => 0.35 + 0.65 * Math.max(0, Math.sin((t / 5.5) * 2 * Math.PI)) ** 1.6), 1.2),
  // the sort of quiet a building has
  room: () => round(pass(hiss(6, 23), "low", 170, 0.7), 1),
  // something with the power on: one note, and the note above it, and they never waver
  hum: () => { const w = secs(4); for (let i = 0; i < w.length; i++) { const t = (2 * Math.PI * i) / RATE; w[i] = 0.6 * Math.sin(t * 100) + 0.3 * Math.sin(t * 200) + 0.16 * Math.sin(t * 300) + 0.05 * Math.sin(t * 1200); } return w; },
};
const beds = new Map<string, Wave>();
export function bed(what: string): Wave {
  let w = beds.get(what);
  if (!w) {
    w = BEDS[what]();
    let sum = 0;
    for (const v of w) sum += v * v;
    // all as loud as each other to begin with, so what's written in the player is what's heard
    const k = 0.12 / Math.sqrt(sum / w.length);
    for (let i = 0; i < w.length; i++) w[i] = Math.max(-0.95, Math.min(0.95, w[i] * k));
    beds.set(what, w);
  }
  return w;
}
