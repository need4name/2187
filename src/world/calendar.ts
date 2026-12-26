// Days, dates, light and weather. The first day is 2 May 2187, "months after" the day it all stopped. The light is
// worked out from where the town really is (52.35 degrees north): long days in June, eight hours in December. The
// weather comes from the seed, so a wet week is a wet week however you play it.
import { fork } from "../lineage/rng";
import type { World } from "./types";

const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FIRST = 121; // 2 May, counting 1 January as 0
export const FELL = -109; // the day it stopped: 13 January
const LAT = (52.35 * Math.PI) / 180;

export const dayOf = (t: number) => Math.floor(t / 24);
export const hourOf = (t: number) => t - Math.floor(t / 24) * 24;
export const ofYear = (day: number) => (((FIRST + day) % 365) + 365) % 365;
export const yearOf = (day: number) => 2187 + Math.floor((FIRST + day) / 365);

export function dateOf(day: number): { d: number; month: string; year: number; says: string } {
  let n = ofYear(day), m = 0;
  while (n >= LENGTHS[m]) n -= LENGTHS[m++];
  return { d: n + 1, month: MONTHS[m], year: yearOf(day), says: `${n + 1} ${MONTHS[m]}` };
}

export type Season = "winter" | "spring" | "summer" | "autumn";
export const seasonOf = (day: number): Season => {
  const n = ofYear(day);
  return n < 59 || n >= 334 ? "winter" : n < 151 ? "spring" : n < 243 ? "summer" : "autumn";
};

/** When the sun comes up and goes down, in hours. */
export function light(day: number): { dawn: number; dusk: number } {
  const tilt = 0.4093 * Math.sin((2 * Math.PI * (ofYear(day) - 80)) / 365);
  const half = (Math.acos(-Math.tan(LAT) * Math.tan(tilt)) * 12) / Math.PI + 0.15;
  return { dawn: 12 - half, dusk: 12 + half };
}
export const isDark = (t: number) => {
  const { dawn, dusk } = light(dayOf(t)), h = hourOf(t);
  return h < dawn - 0.25 || h > dusk + 0.25;
};

/** The eight parts of a day, each about three hours. What they're called goes with the light. */
export const PARTS = [2, 5, 8, 11, 14, 17, 20, 23];
export function partOf(t: number): { at: number; says: string; till: number } {
  const h = hourOf(t), { dawn, dusk } = light(dayOf(t));
  let i = PARTS.length - 1;
  for (let k = 0; k < PARTS.length; k++) if (h >= PARTS[k] - 1e-9) i = k;
  if (h < PARTS[0]) i = PARTS.length - 1;
  const at = PARTS[i], till = PARTS[(i + 1) % PARTS.length];
  const says =
    at === 2 ? "the small hours"
    : at === 5 ? (dawn < 6 ? "first light" : "before dawn")
    : at === 8 ? (dawn > 7.3 ? "first light" : "morning")
    : at === 11 ? "midday"
    : at === 14 ? "afternoon"
    : at === 17 ? (dusk < 17.4 ? "nightfall" : "evening")
    : at === 20 ? (dusk > 19.9 ? "dusk" : "night")
    : "midnight";
  return { at, says, till };
}
/** When the next part of the day starts. */
export function nextPart(t: number): number {
  const h = hourOf(t), day = dayOf(t) * 24;
  for (const p of PARTS) if (p > h + 1e-6) return day + p;
  return day + 24 + PARTS[0];
}

export type Sky = "clear" | "cloud" | "rain" | "storm" | "scorch" | "frost" | "snow" | "dust";
export interface Weather {
  sky: Sky;
  heat: number; // the middle of the day, in degrees
  rain: number; // how much a tank catches, 0 to 1.5
}
// The year as agreed (bible 14.1): scorched dry summers, the first big rains in October, mild wet winters. How much wetter
// or drier each month is than the last few days would have it.
const DAMP = [0.1, 0.08, 0.03, 0, -0.02, -0.1, -0.13, -0.11, -0.05, 0.11, 0.14, 0.11];
/** The white week, once every few winters and always in the first: the day the snow comes, and how long it lies. */
export function whiteWeek(w: Pick<World, "seed">, year: number): { from: number; days: number } | null {
  const r = fork(w.seed, `white${year}`), start = Math.round((year - 2187) * 365) - FIRST;
  return year === 2188 || r.chance(0.3) ? { from: start + 8 + Math.floor(r.next() * 34), days: 6 + Math.floor(r.next() * 4) } : null;
}
/** Dust on the west wind, for a day or two at the end of every summer. */
export function dustStorm(w: Pick<World, "seed">, year: number): { from: number; days: number } {
  const r = fork(w.seed, `dust${year}`);
  return { from: Math.round((year - 2187) * 365) - FIRST + 230 + Math.floor(r.next() * 36), days: 1 + Math.floor(r.next() * 2) };
}
const during = (s: { from: number; days: number } | null, day: number) => s !== null && day >= s.from && day < s.from + s.days;
/** There's snow on the ground. */
export const lying = (w: Pick<World, "seed">, day: number) => during(whiteWeek(w, yearOf(day)), day);

/** The weather on a day. Hot spells and wet spells last a few days, because the days either side pull on it. */
export function weatherOf(w: Pick<World, "seed">, day: number): Weather {
  const n = ofYear(day), swing = -Math.cos((2 * Math.PI * (n - 15)) / 365), damp = DAMP[MONTHS.indexOf(dateOf(day).month)];
  const spell = (what: string, size: number) => {
    const a = Math.floor(day / size), u = day / size - a;
    const x = fork(w.seed, `${what}${a}`).next(), y = fork(w.seed, `${what}${a + 1}`).next();
    return x + (y - x) * (u * u * (3 - 2 * u));
  };
  const r = fork(w.seed, `sky${day}`), warm = 17 + swing * 12 + (spell("warm", 5) - 0.5) * (swing > 0 ? 17 : 11) + (r.next() - 0.5) * 4;
  // it's fine for the first two days, whatever comes after
  if (day === 0 || day === 1) return { sky: "clear", heat: 19 + r.next() * 3, rain: 0 };
  if (lying(w, day)) {
    const first = day === whiteWeek(w, yearOf(day))!.from;
    return first || r.chance(0.3) ? { sky: "snow", heat: -1 - r.next() * 2, rain: 0.2 } : { sky: "frost", heat: -2 - r.next() * 3, rain: 0 };
  }
  if (during(dustStorm(w, yearOf(day)), day)) return { sky: "dust", heat: Math.min(32, Math.max(27, warm)), rain: 0 };
  // one day in every eight it'll rain whatever else is going on, unless it's far too hot to
  const due = Math.floor(day / 8), rains = Math.floor(fork(w.seed, `due${due}`).next() * 8) === day - due * 8;
  const wet = Math.max(rains ? 0.6 + r.next() * 0.3 : 0, spell("wet", 4) * 0.7 + r.next() * 0.3 + damp);
  if (warm >= 33) return { sky: "scorch", heat: warm, rain: 0 };
  if (wet > 0.78) return { sky: "storm", heat: warm, rain: 1.5 };
  if (wet > 0.58) return { sky: "rain", heat: Math.max(2, warm), rain: 0.9 };
  if (warm < 2) return { sky: "frost", heat: warm, rain: 0 };
  return { sky: wet > 0.42 ? "cloud" : "clear", heat: warm, rain: 0 };
}
/** What each kind of weather does to anybody out in it: how far they can see, how far off they're heard, how much it takes out of them. */
export const OUT_IN: Record<Sky, { sees: number; heard: number; tires: number }> = {
  clear: { sees: 1, heard: 1, tires: 1 }, cloud: { sees: 1, heard: 1, tires: 1 }, scorch: { sees: 0.88, heard: 1, tires: 1.7 },
  rain: { sees: 0.86, heard: 0.76, tires: 1.15 }, storm: { sees: 0.72, heard: 0.52, tires: 1.4 },
  frost: { sees: 1, heard: 1.08, tires: 1.1 }, snow: { sees: 0.82, heard: 0.8, tires: 1.4 }, dust: { sees: 0.42, heard: 0.55, tires: 1.6 },
};
export const outIn = (w: Pick<World, "seed">, t: number) => OUT_IN[weatherOf(w, dayOf(t)).sky];
/** Whether the dead stay out in daylight: they only shelter from heat. 0 in summer, 1 in a hard frost. */
export const coldDead = (heat: number) => Math.max(0, Math.min(1, (9 - heat) / 9));
/** How far the sun's got with the ones that stand out in it: nothing first thing or on a cool day, and 1 when the last of
 *  them drops, late on the afternoon of a scorcher. */
export const cooking = (heat: number, hour: number) => Math.max(0, Math.min(1, (heat - 14) / 16)) * Math.max(0, Math.min(1, (hour - 8) / 9));
export const sunOn = (w: Pick<World, "seed">, t: number) => (isDark(t) ? 0 : cooking(weatherOf(w, dayOf(t)).heat, hourOf(t)));
