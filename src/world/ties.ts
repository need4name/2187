// What people are to each other: the name two people's bond is kept under, and what being together does to it.
import { clamp, dice } from "./dice";
import { hashSeed } from "../lineage/rng";
import { hasMark } from "./people";
import type { Bond, Person, World } from "./types";

export const bondKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** What's between two people; made up the first time they meet, from who they both are. */
export function bond(w: World, a: Person, b: Person): Bond {
  const k = bondKey(a.id, b.id);
  if (!w.bonds[k]) w.bonds[k] = { like: Math.round(suits(a, b) * 6), spark: (hashSeed(w.seed, k) % 2001) / 1000 - 1, tie: a.parents?.includes(b.id) || b.parents?.includes(a.id) || (a.parents && b.parents && a.parents.some((x) => b.parents!.includes(x))) ? "kin" : "", since: w.t };
  return w.bonds[k];
}
export const likes = (w: World, a: Person, b: Person) => bond(w, a, b).like;
/** Whether two people are the sort to get on: the same way about most things, and not both impatient. */
export function suits(a: Person, b: Person): number {
  let v = 1.6;
  for (const n of ["brave", "kind", "generous", "honest", "patient", "loyal"] as const) v -= Math.abs(a.nature[n] - b.nature[n]) * 0.34;
  if (a.nature.patient < 0 && b.nature.patient < 0) v -= 0.6;
  if ((hasMark(a, "machinehater") && b.implants.length) || (hasMark(b, "machinehater") && a.implants.length)) v -= 1.4;
  return clamp(v, -2, 2);
}
/** Time spent together, in hours. The first little while counts most. */
export function together(w: World, people: Person[], hours: number, warm = 1) {
  const r = dice(w);
  for (let i = 0; i < people.length; i++)
    for (let j = i + 1; j < people.length; j++) {
      const b = bond(w, people[i], people[j]), s = suits(people[i], people[j]) + 0.55;
      b.like = clamp(b.like + s * hours * 0.13 * warm * (s > 0 ? 1 - Math.max(0, b.like) / 118 : 1) * (0.6 + r.next() * 0.8), -100, 100);
    }
}
/** The people somebody's closest to, most first. */
export const closest = (w: World, p: Person, min = 25): { id: string; bond: Bond }[] =>
  Object.entries(w.bonds)
    .filter(([k, b]) => b.like >= min && k.split("|").includes(p.id))
    .map(([k, b]) => ({ id: k.split("|").find((x) => x !== p.id)!, bond: b }))
    .filter((x) => w.people[x.id] && !w.people[x.id].dead)
    .sort((a, b) => b.bond.like - a.bond.like);
export const partnerOf = (w: World, p: Person): Person | null => {
  for (const [k, b] of Object.entries(w.bonds)) if (b.tie === "together" && k.split("|").includes(p.id)) {
    const o = w.people[k.split("|").find((x) => x !== p.id)!];
    if (o && !o.dead) return o;
  }
  return null;
};
