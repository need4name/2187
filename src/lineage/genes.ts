// Genes and inheritance. Game-agnostic: every game supplies its own traits in a content pack.
//
// Each person carries two copies of every trait, one from each parent. What shows depends on the
// trait's rule:
//   dominant  the stronger of the two copies shows (`wins` lists strength, strongest first; without it,
//             list order is strength);
//             the weaker one can hide and reappear in grandchildren.
//   blend     the two copies meet in the middle of an ordered scale (light..dark, straight..coily);
//             an exact tie between two steps is settled per person, so siblings can differ.
//   additive  many small genes add up (height, build). Children land near their parents' average
//             with natural spread, and extremes drift back towards the middle over generations.

import { Rng, fork, makeRng } from './rng';

export type TraitDef =
  | { id: string; kind: 'dominant'; alleles: string[]; /** strongest first; defaults to `alleles` order */ wins?: string[] }
  | { id: string; kind: 'blend'; alleles: string[] }
  | { id: string; kind: 'additive'; loci: number };

/** How common each variant is among founders of a population. Missing traits use even odds. */
export interface Population {
  /**
   * For dominant/blend traits: how often each variant should SHOW among founders (any scale; normalised).
   * The engine works out the hidden copies needed to produce that (see `alleleMix`).
   * For additive traits: chance of each "high" gene (0..1).
   */
  [traitId: string]: Record<string, number> | number;
}

export interface Pack {
  name: string;
  traits: TraitDef[];
  populations: Record<string, Population>;
  /** Chance per trait, per gene passed on, of a new variant appearing. */
  mutationRate: number;
}

/** Discrete traits: [from mother, from father]. Additive traits: 0/1 per gene copy, mother/father interleaved. */
export type Gene = [string, string] | number[];

export interface Genome {
  seed: number;
  genes: Record<string, Gene>;
}

/** What shows. Discrete traits give an allele name; additive traits give a value in [-1, 1]. */
export type Phenotype = Record<string, string | number>;

export function validatePack(pack: Pack): void {
  const ids = new Set<string>();
  for (const t of pack.traits) {
    if (ids.has(t.id)) throw new Error(`duplicate trait ${t.id}`);
    ids.add(t.id);
    if (t.kind === 'additive') {
      if (!(t.loci >= 1)) throw new Error(`${t.id}: loci must be >= 1`);
    } else if (t.alleles.length < 2 || new Set(t.alleles).size !== t.alleles.length) {
      throw new Error(`${t.id}: needs two or more distinct alleles`);
    } else if (t.kind === 'dominant' && t.wins) {
      const ok = t.wins.length === t.alleles.length && t.alleles.every((a) => t.wins!.includes(a));
      if (!ok) throw new Error(`${t.id}: wins must list every allele exactly once`);
    }
  }
  for (const [name, pop] of Object.entries(pack.populations)) {
    for (const [tid, f] of Object.entries(pop)) {
      const t = pack.traits.find((x) => x.id === tid);
      if (!t) throw new Error(`population ${name}: unknown trait ${tid}`);
      if (t.kind === 'additive') {
        if (typeof f !== 'number' || f < 0 || f > 1) throw new Error(`population ${name}.${tid}: expected 0..1`);
      } else {
        if (typeof f !== 'object') throw new Error(`population ${name}.${tid}: expected allele weights`);
        for (const a of Object.keys(f)) if (!t.alleles.includes(a)) throw new Error(`population ${name}.${tid}: unknown allele ${a}`);
      }
    }
  }
}

/** Traits a population leaves out (they would silently fall back to even odds). Packs can test for none. */
export function missingTraits(pack: Pack): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [name, pop] of Object.entries(pack.populations)) {
    const miss = pack.traits.map((t) => t.id).filter((id) => !(id in pop));
    if (miss.length) out[name] = miss;
  }
  return out;
}

/** Strength of each allele (by list index) for a dominant trait: 0 is strongest. */
function strength(t: Exclude<TraitDef, { kind: 'additive' }>): number[] {
  return t.kind === 'dominant' && t.wins ? t.alleles.map((a) => t.wins!.indexOf(a)) : t.alleles.map((_, i) => i);
}

/** Chance of each shown variant when both copies are drawn independently from allele mix `q`. */
export function shownMix(t: Exclude<TraitDef, { kind: 'additive' }>, q: number[]): number[] {
  const n = q.length, out = new Array(n).fill(0), st = strength(t);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const p = q[i] * q[j];
      if (t.kind === 'dominant') out[st[i] <= st[j] ? i : j] += p;
      else if ((i + j) % 2 === 0) out[(i + j) / 2] += p;
      else { out[(i + j - 1) / 2] += p / 2; out[(i + j + 1) / 2] += p / 2; }
    }
  return out;
}

/**
 * The hidden allele mix that makes founders SHOW the wanted mix.
 * Dominant traits are solved exactly. Blend traits are fitted numerically; a blend can't always hit
 * every target (two copies pull towards the middle), so the result is the closest reachable mix.
 */
export function alleleMix(t: Exclude<TraitDef, { kind: 'additive' }>, want: number[]): number[] {
  const tot = want.reduce((a, b) => a + b, 0);
  if (!(tot > 0)) throw new Error(`${t.id}: weights must add up to more than 0`);
  const w = want.map((x) => x / tot);
  if (t.kind === 'dominant') {
    // Taking alleles strongest first: P(shown is one of the k strongest) = 1 - (1 - Q_k)^2,
    // where Q_k is the allele mix of the k strongest.
    const st = strength(t), order = w.map((_, i) => i).sort((a, b) => st[a] - st[b]);
    const q = new Array(w.length).fill(0); let S = 0, Q = 0;
    for (const i of order) { S += w[i]; const nq = 1 - Math.sqrt(Math.max(0, 1 - S)); q[i] = nq - Q; Q = nq; }
    return q;
  }
  // blend: not every target is reachable (two copies pull towards the middle), and many hidden mixes
  // give the same look. Search hidden mixes (as softmax weights) by deterministic pattern search,
  // from several starts, with a light penalty that keeps every variant in the hidden pool.
  const n = w.length;
  const soft = (x: number[]) => { const m = Math.max(...x), e = x.map((v) => Math.exp(v - m)), z = e.reduce((a, b) => a + b, 0); return e.map((v) => v / z); };
  const cost = (x: number[]) => {
    const q = soft(x);
    return shownMix(t, q).reduce((c, v, i) => c + (v - w[i]) ** 2, 0) - BLEND_KEEP * q.reduce((c, v) => c + Math.log(v), 0) / n;
  };
  const search = (start: number[]) => {
    let x = start.map((v) => Math.log(Math.max(v, 1e-3))), c = cost(x);
    for (let h = 1; h > 1e-5; ) {
      let moved = false;
      for (let k = 0; k < n; k++)
        for (const d of [h, -h]) {
          const y = x.slice(); y[k] += d; const cy = cost(y);
          if (cy < c) { x = y; c = cy; moved = true; }
        }
      if (!moved) h /= 2;
    }
    return { x, c };
  };
  const starts = [w, w.map(() => 1), w.map((v) => v * v), w.map((v, i) => v + (i === 0 || i === n - 1 ? 0.3 : 0))];
  return soft(starts.map(search).reduce((a, b) => (b.c < a.c ? b : a)).x);
}
/** How strongly blend fitting keeps rare variants in the hidden pool (small: accuracy comes first). */
const BLEND_KEEP = 1e-3;

const mixCache = new WeakMap<object, number[]>();
function founderAllele(t: Exclude<TraitDef, { kind: 'additive' }>, pop: Population | undefined, rng: Rng): string {
  const f = pop?.[t.id];
  if (!f || typeof f !== 'object') return rng.pick(t.alleles);
  let q = mixCache.get(f);
  if (!q) { q = alleleMix(t, t.alleles.map((a) => f[a] ?? 0)); mixCache.set(f, q); }
  return rng.weighted(t.alleles, q);
}

/** A person with no recorded parents, drawn from a population's mix. */
export function founder(pack: Pack, population: string | undefined, seed: number): Genome {
  const pop = population ? pack.populations[population] : undefined;
  if (population && !pop) throw new Error(`unknown population ${population}`);
  const genes: Record<string, Gene> = {};
  for (const t of pack.traits) {
    const rng = fork(seed, `founder:${t.id}`);
    if (t.kind === 'additive') {
      const p = typeof pop?.[t.id] === 'number' ? (pop[t.id] as number) : 0.5;
      genes[t.id] = Array.from({ length: t.loci * 2 }, () => (rng.chance(p) ? 1 : 0));
    } else {
      genes[t.id] = [founderAllele(t, pop, rng), founderAllele(t, pop, rng)];
    }
  }
  return { seed, genes };
}

/** A child: one copy of each gene from each parent, chosen at random, with rare new variants. */
export function inherit(pack: Pack, mother: Genome, father: Genome, seed: number): Genome {
  const genes: Record<string, Gene> = {};
  for (const t of pack.traits) {
    const rng = fork(seed, `inherit:${t.id}`);
    const m = mother.genes[t.id], f = father.genes[t.id];
    if (!m || !f) throw new Error(`parent missing trait ${t.id}`);
    if (t.kind === 'additive') {
      const mm = m as number[], ff = f as number[];
      const child: number[] = [];
      for (let i = 0; i < t.loci; i++) {
        let a = mm[2 * i + rng.int(0, 1)], b = ff[2 * i + rng.int(0, 1)];
        if (rng.chance(pack.mutationRate)) a = 1 - a;
        if (rng.chance(pack.mutationRate)) b = 1 - b;
        child.push(a, b);
      }
      genes[t.id] = child;
    } else {
      let a = (m as [string, string])[rng.int(0, 1)], b = (f as [string, string])[rng.int(0, 1)];
      if (rng.chance(pack.mutationRate)) a = rng.pick(t.alleles);
      if (rng.chance(pack.mutationRate)) b = rng.pick(t.alleles);
      genes[t.id] = [a, b];
    }
  }
  return { seed, genes };
}

/** What shows on this person. Pure: the same genome always gives the same result. */
export function express(pack: Pack, g: Genome): Phenotype {
  const out: Phenotype = {};
  for (const t of pack.traits) {
    const gene = g.genes[t.id];
    if (t.kind === 'additive') {
      const v = gene as number[];
      const high = v.reduce((s, x) => s + x, 0);
      out[t.id] = (high / v.length) * 2 - 1; // -1 (all low) .. 1 (all high)
      continue;
    }
    const [a, b] = gene as [string, string];
    const i = t.alleles.indexOf(a), j = t.alleles.indexOf(b);
    if (i < 0 || j < 0) throw new Error(`${t.id}: unknown allele in genome`);
    if (t.kind === 'dominant') { const st = strength(t); out[t.id] = t.alleles[st[i] <= st[j] ? i : j]; }
    else {
      const s = i + j;
      out[t.id] = s % 2 === 0 ? t.alleles[s / 2] : t.alleles[(s - 1) / 2 + fork(g.seed, `tie:${t.id}`).int(0, 1)];
    }
  }
  return out;
}

/** Variants a person carries but doesn't show (dominant traits only). */
export function hidden(pack: Pack, g: Genome): Record<string, string> {
  const shown = express(pack, g);
  const out: Record<string, string> = {};
  for (const t of pack.traits) {
    if (t.kind !== 'dominant') continue;
    const [a, b] = g.genes[t.id] as [string, string];
    const other = a === shown[t.id] ? b : a;
    if (other !== shown[t.id]) out[t.id] = other;
  }
  return out;
}

/** Convenience for tools and tests: a stream of child seeds from one family seed. */
export function seeds(seed: number): () => number {
  const rng = makeRng(seed);
  return () => rng.seed();
}
