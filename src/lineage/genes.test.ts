import { describe, it, expect } from 'vitest';
import { Pack, Genome, founder, inherit, express, hidden, validatePack, seeds } from './genes';
import { makeRng, fork } from './rng';
import people from '../content/people/lineage.json';

// A tiny test pack, independent of any game.
const pack: Pack = {
  name: 'test',
  mutationRate: 0,
  traits: [
    { id: 'colour', kind: 'dominant', alleles: ['dark', 'light'] },
    { id: 'tone', kind: 'blend', alleles: ['t0', 't1', 't2', 't3', 't4'] },
    { id: 'height', kind: 'additive', loci: 10 },
  ],
  populations: { tall: { height: 0.9 }, short: { height: 0.1 } },
};
const g = (colour: [string, string], tone: [string, string], height = Array(20).fill(0)): Genome =>
  ({ seed: 1, genes: { colour, tone, height } });

describe('rng', () => {
  it('repeats exactly from the same seed', () => {
    const a = makeRng(42), b = makeRng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('forked streams differ by label and are stable', () => {
    expect(fork(7, 'x').next()).toBe(fork(7, 'x').next());
    expect(fork(7, 'x').next()).not.toBe(fork(7, 'y').next());
  });
});

describe('dominant traits', () => {
  it('the stronger copy shows, the weaker one hides', () => {
    const carrier = g(['dark', 'light'], ['t0', 't0']);
    expect(express(pack, carrier).colour).toBe('dark');
    expect(hidden(pack, carrier).colour).toBe('light');
    expect(hidden(pack, g(['dark', 'dark'], ['t0', 't0'])).colour).toBeUndefined();
  });
  it('two carriers have about one in four children showing the hidden trait', () => {
    const mum = g(['dark', 'light'], ['t0', 't0']), dad = g(['light', 'dark'], ['t0', 't0']);
    const next = seeds(99); let light = 0; const N = 4000;
    for (let i = 0; i < N; i++) if (express(pack, inherit(pack, mum, dad, next())).colour === 'light') light++;
    expect(light / N).toBeGreaterThan(0.22);
    expect(light / N).toBeLessThan(0.28);
  });
  it('without mutation, children only ever have their parents\' variants', () => {
    const mum = g(['dark', 'dark'], ['t0', 't0']), dad = g(['dark', 'dark'], ['t4', 't4']);
    const next = seeds(3);
    for (let i = 0; i < 500; i++) expect(inherit(pack, mum, dad, next()).genes.colour).toEqual(['dark', 'dark']);
  });
});

describe('blend traits', () => {
  it('meets in the middle', () => {
    expect(express(pack, g(['dark', 'dark'], ['t0', 't4'])).tone).toBe('t2');
  });
  it('an exact tie between two steps is settled per person, and stays settled', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 50; s++) {
      const p: Genome = { seed: s, genes: { colour: ['dark', 'dark'], tone: ['t0', 't1'], height: Array(20).fill(0) } };
      const v = express(pack, p).tone as string;
      expect(express(pack, p).tone).toBe(v);
      seen.add(v);
    }
    expect(seen).toEqual(new Set(['t0', 't1']));
  });
  it('a light and a dark parent can still have a child lighter or darker than both meet', () => {
    const mum = g(['dark', 'dark'], ['t0', 't4']), dad = g(['dark', 'dark'], ['t0', 't4']);
    const next = seeds(5); const tones = new Set<string>();
    for (let i = 0; i < 300; i++) tones.add(express(pack, inherit(pack, mum, dad, next())).tone as string);
    expect(tones.has('t0') && tones.has('t2') && tones.has('t4')).toBe(true);
  });
});

describe('additive traits', () => {
  it('children land near their parents\' average', () => {
    const tall = founder(pack, 'tall', 1), short = founder(pack, 'short', 2);
    const next = seeds(8); let sum = 0; const N = 2000;
    for (let i = 0; i < N; i++) sum += express(pack, inherit(pack, tall, short, next())).height as number;
    const mid = ((express(pack, tall).height as number) + (express(pack, short).height as number)) / 2;
    expect(Math.abs(sum / N - mid)).toBeLessThan(0.05);
  });
  it('populations differ: founders from a tall population are taller on average', () => {
    let t = 0, s = 0;
    for (let i = 0; i < 300; i++) {
      t += express(pack, founder(pack, 'tall', i)).height as number;
      s += express(pack, founder(pack, 'short', i)).height as number;
    }
    expect(t / 300).toBeGreaterThan(0.5);
    expect(s / 300).toBeLessThan(-0.5);
  });
});

describe('determinism', () => {
  it('the same seeds give the same family, every time', () => {
    const a1 = founder(pack, undefined, 10), b1 = founder(pack, undefined, 11);
    const a2 = founder(pack, undefined, 10), b2 = founder(pack, undefined, 11);
    expect(inherit(pack, a1, b1, 77)).toEqual(inherit(pack, a2, b2, 77));
  });
});

describe('2187 content pack', () => {
  it('is valid', () => {
    expect(() => validatePack(people as Pack)).not.toThrow();
  });
  it('rejects mistakes in content', () => {
    expect(() => validatePack({ ...pack, populations: { x: { colour: { purple: 1 } } } })).toThrow(/unknown allele/);
    expect(() => validatePack({ ...pack, traits: [...pack.traits, pack.traits[0]] })).toThrow(/duplicate/);
  });
  it('Hong Kong founders have black hair far more often than Marlbrook founders', () => {
    const P = people as Pack; let hk = 0, mb = 0;
    for (let i = 0; i < 1000; i++) {
      if (express(P, founder(P, 'hong-kong', i)).hairColour === 'black') hk++;
      if (express(P, founder(P, 'marlbrook', i)).hairColour === 'black') mb++;
    }
    expect(hk).toBeGreaterThan(mb);
  });
});
