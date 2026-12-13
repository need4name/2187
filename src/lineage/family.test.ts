import { describe, it, expect } from 'vitest';
import { Pack } from './genes';
import { Registry, addFounder, addChild, relatedness, inbreeding, canPair, childrenOf } from './family';

const pack: Pack = { name: 't', mutationRate: 0, traits: [{ id: 'c', kind: 'dominant', alleles: ['a', 'b'] }], populations: {} };

// A small fixed family:  gm+gf -> mum, aunt ;  mum+dad -> kid1, kid2 ;  aunt+uncle -> cousin ;  kid1(F)+kid2(M) -> inbred
function build(): Registry {
  let r: Registry = {};
  r = addFounder(r, pack, { id: 'gm', born: 0, seed: 1, sex: 'F' });
  r = addFounder(r, pack, { id: 'gf', born: 0, seed: 2, sex: 'M' });
  r = addFounder(r, pack, { id: 'dad', born: 20, seed: 3, sex: 'M' });
  r = addFounder(r, pack, { id: 'uncle', born: 20, seed: 4, sex: 'M' });
  r = addChild(r, pack, { id: 'mum', mother: 'gm', father: 'gf', born: 20, seed: 5, sex: 'F' });
  r = addChild(r, pack, { id: 'aunt', mother: 'gm', father: 'gf', born: 22, seed: 6, sex: 'F' });
  r = addChild(r, pack, { id: 'kid1', mother: 'mum', father: 'dad', born: 40, seed: 7, sex: 'F' });
  r = addChild(r, pack, { id: 'kid2', mother: 'mum', father: 'dad', born: 42, seed: 8, sex: 'M' });
  r = addChild(r, pack, { id: 'cousin', mother: 'aunt', father: 'uncle', born: 41, seed: 9, sex: 'M' });
  r = addChild(r, pack, { id: 'inbred', mother: 'kid1', father: 'kid2', born: 60, seed: 10 });
  return r;
}

describe('families', () => {
  const r = build();
  it('relatedness matches the textbook values', () => {
    expect(relatedness(r, 'gm', 'gf')).toBe(0);
    expect(relatedness(r, 'mum', 'gm')).toBe(0.5);
    expect(relatedness(r, 'mum', 'aunt')).toBe(0.5);
    expect(relatedness(r, 'kid1', 'gm')).toBe(0.25);
    expect(relatedness(r, 'kid1', 'aunt')).toBe(0.25);
    expect(relatedness(r, 'kid1', 'cousin')).toBe(0.125);
    expect(relatedness(r, 'kid1', 'kid1')).toBe(1);
  });
  it('the child of siblings is inbred by a quarter; others are not', () => {
    expect(inbreeding(r, 'inbred')).toBe(0.25);
    expect(inbreeding(r, 'kid1')).toBe(0);
  });
  it('blocks close relatives from pairing by default, allows unrelated people', () => {
    expect(canPair(r, 'kid1', 'kid2')).toBe(false);
    expect(canPair(r, 'kid1', 'cousin')).toBe(false);
    expect(canPair(r, 'kid1', 'uncle')).toBe(true);
    expect(canPair(r, 'kid1', 'cousin', 0.2)).toBe(true);
    expect(canPair(r, 'mum', 'aunt')).toBe(false); // same sex
  });
  it('never changes the registry it was given', () => {
    const before = JSON.stringify(r);
    addFounder(r, pack, { id: 'new', born: 0, seed: 11 });
    expect(JSON.stringify(r)).toBe(before);
  });
  it('lists children in birth order', () => {
    expect(childrenOf(r, 'mum').map((p) => p.id)).toEqual(['kid1', 'kid2']);
  });
  it('rejects impossible births', () => {
    expect(() => addChild(r, pack, { id: 'x', mother: 'dad', father: 'mum', born: 50, seed: 1 })).toThrow();
    expect(() => addChild(r, pack, { id: 'kid1', mother: 'mum', father: 'dad', born: 50, seed: 1 })).toThrow(/taken/);
  });
});
