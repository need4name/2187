// People and families. Game-agnostic. State in, state out: functions never change the registry
// they are given; they return a new one.

import { Genome, Pack, founder as founderGenome, inherit } from './genes';
import { fork } from './rng';

export type Sex = 'F' | 'M';

export interface Person {
  id: string;
  sex: Sex;
  born: number;
  genome: Genome;
  mother?: string;
  father?: string;
  population?: string;
}

export type Registry = Readonly<Record<string, Person>>;

export function addFounder(reg: Registry, pack: Pack, opts: { id: string; population?: string; born: number; seed: number; sex?: Sex }): Registry {
  if (reg[opts.id]) throw new Error(`id taken: ${opts.id}`);
  const sex = opts.sex ?? (fork(opts.seed, 'sex').chance(0.5) ? 'F' : 'M');
  const p: Person = { id: opts.id, sex, born: opts.born, genome: founderGenome(pack, opts.population, opts.seed), population: opts.population };
  return { ...reg, [p.id]: p };
}

export function addChild(reg: Registry, pack: Pack, opts: { id: string; mother: string; father: string; born: number; seed: number; sex?: Sex }): Registry {
  const m = reg[opts.mother], f = reg[opts.father];
  if (!m || !f) throw new Error('unknown parent');
  if (m.sex !== 'F' || f.sex !== 'M') throw new Error('mother must be F and father M');
  if (reg[opts.id]) throw new Error(`id taken: ${opts.id}`);
  const sex = opts.sex ?? (fork(opts.seed, 'sex').chance(0.5) ? 'F' : 'M');
  const p: Person = { id: opts.id, sex, born: opts.born, genome: inherit(pack, m.genome, f.genome, opts.seed), mother: m.id, father: f.id };
  return { ...reg, [p.id]: p };
}

/** Kinship: the chance that a gene picked from a and the same gene picked from b are copies of one
 *  ancestral gene. Founders are unrelated. Standard recursive definition. */
export function kinship(reg: Registry, a: string, b: string, memo = new Map<string, number>()): number {
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  const A = reg[a], B = reg[b];
  if (!A || !B) throw new Error('unknown person');
  let k: number;
  if (a === b) {
    k = A.mother && A.father ? (1 + kinship(reg, A.mother, A.father, memo)) / 2 : 0.5;
  } else {
    // recurse through whichever of the two is younger (cannot be the other's ancestor)
    const young = A.born > B.born || (A.born === B.born && a > b) ? A : B;
    const other = young === A ? B : A;
    if (!young.mother || !young.father) k = 0;
    else k = (kinship(reg, young.mother, other.id, memo) + kinship(reg, young.father, other.id, memo)) / 2;
  }
  memo.set(key, k);
  return k;
}

/** How related two people are: 1 = same person, 0.5 = parent/child or siblings, 0.25 = half-siblings,
 *  grandparents, uncles/aunts; 0.125 = first cousins. */
export function relatedness(reg: Registry, a: string, b: string, memo?: Map<string, number>): number {
  return 2 * kinship(reg, a, b, memo);
}

/** How inbred someone is: 0 for unrelated parents, 0.25 for the child of siblings. */
export function inbreeding(reg: Registry, id: string, memo?: Map<string, number>): number {
  const p = reg[id];
  return p.mother && p.father ? kinship(reg, p.mother, p.father, memo) : 0;
}

/** May these two have children together? Blocks anyone closer than the given relatedness (default: first cousins and closer). */
export function canPair(reg: Registry, a: string, b: string, maxRelatedness = 0.1, memo?: Map<string, number>): boolean {
  const A = reg[a], B = reg[b];
  if (!A || !B || A.sex === B.sex) return false;
  return relatedness(reg, a, b, memo) < maxRelatedness;
}

export function childrenOf(reg: Registry, id: string): Person[] {
  return Object.values(reg).filter((p) => p.mother === id || p.father === id).sort((x, y) => x.born - y.born || (x.id < y.id ? -1 : 1));
}
