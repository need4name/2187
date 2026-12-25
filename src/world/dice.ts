// The dice every rule throws. Where the next throw comes from is part of the world, so the same choices always lead to
// the same days, a saved game carries on exactly as it would have, and nothing ever uses the clock or Math.random.
import { hashSeed, roll, type Rng } from "../lineage/rng";
import type { World } from "./types";

export function dice(w: { dice: number }): Rng {
  const next = () => {
    const [v, s] = roll(w.dice);
    w.dice = s;
    return v;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.min(items.length - 1, Math.floor(next() * items.length))],
    weighted: (items, weights) => {
      let x = next() * weights.reduce((s, v) => s + Math.max(0, v), 0);
      for (let i = 0; i < items.length; i++) if ((x -= Math.max(0, weights[i])) < 0) return items[i];
      return items[items.length - 1];
    },
    chance: (p) => next() < p,
    seed: () => Math.floor(next() * 4294967296) >>> 0,
  };
}

/** The nth thing off a list, going round it so that nothing comes up twice until everything's come up once. */
export const nextOf = <T>(l: readonly T[], seed: number, n: number): T => l[((seed >>> 0) + n * ([7, 5, 11, 3].find((s) => l.length % s) ?? 1)) % l.length];
/** Whichever way of saying it is next, keeping count of how often it's been said. */
export function inTurn<T>(w: { seed: number; flags: Record<string, number> }, what: string, l: readonly T[]): T {
  const k = `said:${what}`, n = w.flags[k] ?? 0;
  if (l.length > 1) w.flags[k] = n + 1;
  return nextOf(l, hashSeed(w.seed, what), n);
}

export const clamp = (v: number, lo = 0, hi = 100) => (v < lo ? lo : v > hi ? hi : v);
export const newId = (w: World, kind: string) => `${kind}${(w.next++).toString(36)}`;
export const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
/** So many a day, thrown as whole things: 2.3 is two, and one more three times in ten. */
export const whole = (r: Rng, v: number) => Math.floor(v) + (r.chance(v - Math.floor(v)) ? 1 : 0);
