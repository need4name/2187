// Genes and inheritance. Game-agnostic: every game supplies its own traits in a content pack.
//
// Each person carries two copies of every trait, one from each parent. What shows depends on the
// trait's rule:
//   dominant  the stronger of the two copies shows (list order = strength, first is strongest);
//             the weaker one can hide and reappear in grandchildren.
//   blend     the two copies meet in the middle of an ordered scale (light..dark, straight..coily);
//             an exact tie between two steps is settled per person, so siblings can differ.
//   additive  many small genes add up (height, build). Children land near their parents' average
//             with natural spread, and extremes drift back towards the middle over generations.

import { Rng, fork, makeRng } from './rng';

export type TraitDef =
  | { id: string; kind: 'dominant'; alleles: string[] }
  | { id: string; kind: 'blend'; alleles: string[] }
  | { id: string; kind: 'additive'; loci: number };

/** How common each variant is among founders of a population. Missing traits use even odds. */
export interface Population {
  /** For dominant/blend traits: weight per allele. For additive traits: chance of each "high" gene (0..1). */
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

function founderAllele(t: Exclude<TraitDef, { kind: 'additive' }>, pop: Population | undefined, rng: Rng): string {
  const f = pop?.[t.id];
  if (f && typeof f === 'object') return rng.weighted(t.alleles, t.alleles.map((a) => f[a] ?? 0));
  return rng.pick(t.alleles);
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
    if (t.kind === 'dominant') out[t.id] = t.alleles[Math.min(i, j)];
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
