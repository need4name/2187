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

export type Sky = "clear" | "cloud" | "rain" | "storm" | "scorch" | "frost" | "snow";
export interface Weather {
  sky: Sky;
  heat: number; // the middle of the day, in degrees
  rain: number; // how much a tank catches, 0 to 1.5
}
/** The weather on a day. Hot spells and wet spells last a few days, because the days either side pull on it. */
export function weatherOf(w: Pick<World, "seed">, day: number): Weather {
  const n = ofYear(day), swing = -Math.cos((2 * Math.PI * (n - 15)) / 365);
  const spell = (what: string, size: number) => {
    const a = Math.floor(day / size), u = day / size - a;
    const x = fork(w.seed, `${what}${a}`).next(), y = fork(w.seed, `${what}${a + 1}`).next();
    return x + (y - x) * (u * u * (3 - 2 * u));
  };
  const r = fork(w.seed, `sky${day}`), warm = 16 + swing * 11 + (spell("warm", 5) - 0.5) * 17 + (r.next() - 0.5) * 4;
  // it's still England: one day in every eight it'll rain whatever else is going on, unless it's far too hot to
  const due = Math.floor(day / 8), rains = Math.floor(fork(w.seed, `due${due}`).next() * 8) === day - due * 8;
  const wet = Math.max(rains ? 0.6 + r.next() * 0.22 : 0, spell("wet", 4) * 0.7 + r.next() * 0.3 - (warm > 28 ? 0.18 : 0));
  if (warm >= 33) return { sky: "scorch", heat: warm, rain: 0 };
  if (wet > 0.78) return { sky: warm < 2 ? "snow" : "storm", heat: warm, rain: warm < 2 ? 0.4 : 1.5 };
  if (wet > 0.58) return { sky: warm < 1 ? "snow" : "rain", heat: warm, rain: warm < 1 ? 0.3 : 0.9 };
  if (warm < 1) return { sky: "frost", heat: warm, rain: 0 };
  return { sky: wet > 0.42 ? "cloud" : "clear", heat: warm, rain: 0 };
}
/** Whether the dead stay out in daylight: they only shelter from heat. 0 in summer, 1 in a hard frost. */
export const coldDead = (heat: number) => Math.max(0, Math.min(1, (9 - heat) / 9));
