// Seeded random numbers. Same seed, same sequence, on every device.
// `fork` derives an independent stream from a parent seed and a label, so adding a
// new random choice in one place never changes results somewhere else.

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  /** One item, uniformly. */
  pick<T>(items: readonly T[]): T;
  /** One item, by weight. Weights need not sum to 1. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T;
  /** True with probability p. */
  chance(p: number): boolean;
  /** A fresh 32-bit seed drawn from this stream. */
  seed(): number;
}

/** Mix a string label into a seed (FNV-1a, then avalanche). */
export function hashSeed(seed: number, label = ''): number {
  let h = (0x811c9dc5 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * One throw of the dice for rules that keep their own place in the sequence as plain state: the number in [0, 1),
 * and the state to use next time. (mulberry32: small, fast, good enough for games.)
 */
export function roll(state: number): [number, number] {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    const [v, b] = roll(a);
    a = b;
    return v;
  };
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => {
      if (items.length === 0) throw new Error('pick from empty list');
      return items[Math.floor(next() * items.length)];
    },
    weighted: (items, weights) => {
      if (items.length !== weights.length || items.length === 0) throw new Error('weighted: bad lists');
      const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
      if (total <= 0) throw new Error('weighted: no positive weight');
      let x = next() * total;
      for (let i = 0; i < items.length; i++) {
        x -= Math.max(0, weights[i]);
        if (x < 0) return items[i];
      }
      return items[items.length - 1];
    },
    chance: (p) => next() < p,
    seed: () => Math.floor(next() * 4294967296) >>> 0,
  };
  return rng;
}

export function fork(seed: number, label: string): Rng {
  return makeRng(hashSeed(seed, label));
}
