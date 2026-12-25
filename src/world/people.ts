// People: where they come from, what they're good at right now, and how they learn. A stat is what somebody was born
// with and grew into, pushed about by their age, what's been done to them, what's been fitted to them and how they
// feel today. Everyone who isn't one of the first eight is made up here from the seed.
import { express, founder, inherit, type Genome } from "../lineage/genes";
import { hashSeed, type Rng } from "../lineage/rng";
import { dayOf } from "./calendar";
import { CREW, FIRST, IMPLANTS, MARKS, N, NAMES, PACK, PASTS, WOUNDS } from "./content";
import { clamp, dice, newId } from "./dice";
import { NATURES, SKILLS, STATS, type Implant, type Looks, type Nature, type Person, type Skill, type Stat, type World } from "./types";

const BODY: readonly Stat[] = ["strength", "speed", "toughness"];

export const ageOf = (w: Pick<World, "t">, p: Pick<Person, "born">): number => (dayOf(w.t) - p.born) / 365;
export const isChild = (w: Pick<World, "t">, p: Pick<Person, "born">) => ageOf(w, p) < 12;
export const alive = (p: Person | undefined): p is Person => !!p && !p.dead;

/** What years do to somebody: bodies peak from their twenties to their forties; heads and hearts go on growing. */
function years(age: number, s: Stat): number {
  const body = BODY.includes(s);
  if (age < 18) return body ? -(18 - age) * 0.42 : -(18 - age) * 0.24;
  if (age > 45) return body ? -(age - 45) * 0.075 : Math.min(1.5, (age - 45) * 0.04);
  return 0;
}

/** How good somebody is at something today. Usually 1 to 10; with the right metal in them, more. */
export function stat(w: World, p: Person, s: Stat): number {
  let v = p.stats[s] + years(ageOf(w, p), s);
  for (const m of p.marks) v += MARKS[m]?.stat[s] ?? 0;
  const standsIn = new Set(p.implants.map((i) => i.kind));
  for (const x of p.wounds) if (!WOUNDS[x.what].fits || !standsIn.has(WOUNDS[x.what].fits!)) v += WOUNDS[x.what].stat[s] ?? 0;
  if (p.camp !== "home" || w.home.stores.charge > 0) for (const i of p.implants) v += (IMPLANTS[i.kind].stat[s] ?? 0) * IMPLANTS.worth[i.grade];
  if (p.tired > 60) v -= p.tired > 85 ? 2 : 1;
  if (p.strain > 70 && (s === "nerve" || s === "wits")) v -= 1;
  if (p.sick > 15 && BODY.includes(s)) v -= p.sick / 22;
  if (p.hurt > 45) v -= p.hurt > 70 ? 2 : 1;
  return clamp(v, 0.5, 15);
}
export function skill(w: World, p: Person, k: Skill): number {
  let v = p.skills[k];
  if (p.camp !== "home" || w.home.stores.charge > 0) for (const i of p.implants) v += (IMPLANTS[i.kind].skill?.[k] ?? 0) * IMPLANTS.worth[i.grade];
  return clamp(v, 0, 14);
}
/** Both together, for anything that takes a knack and some practice. */
export const able = (w: World, p: Person, s: Stat, k: Skill) => stat(w, p, s) * 0.6 + skill(w, p, k) * 0.9;

/** Whether somebody pulls something off: `hard` 5 is everyday, 10 is a lot to ask, 15 is a miracle. */
export const odds = (w: World, p: Person, s: Stat, k: Skill, hard: number) => clamp(0.55 + (able(w, p, s, k) - hard) * 0.075, 0.03, 0.97);

/** They got better at it by doing it. Slower the better they already are; quicker with a good head. */
export function learn(p: Person, k: Skill, much: number) {
  p.skills[k] = clamp(p.skills[k] + much * (1 + (p.stats.wits - 5) * 0.06) * Math.max(0.12, 1 - p.skills[k] / 11), 0, 10);
}

export const strainOn = (p: Person, much: number) => {
  p.strain = clamp(p.strain + much * (much > 0 ? 1.35 - p.stats.nerve * 0.07 : 1));
};
/** Going against somebody's nature, or with it: `kind: 2` is a very kind thing to have done. */
export function against(p: Person, did: Partial<Record<Nature, number>>, much = 6) {
  for (const n of NATURES) {
    const d = did[n];
    if (d) strainOn(p, -p.nature[n] * d * much * 0.5);
  }
}
export const hasMark = (p: Person, m: string) => p.marks.includes(m);
export function mark(w: World, p: Person, m: string) {
  if (!p.marks.includes(m)) p.marks.push(m);
  p.last[`mark:${m}`] = w.t;
}

/** Copies of what shows, for somebody whose looks were drawn before their genes were thought of. */
function genesFrom(ph: Record<string, string | number>, seed: number): Genome {
  const genes: Genome["genes"] = {};
  for (const t of PACK.traits) {
    if (t.kind === "additive") {
      const high = Math.round(((Number(ph[t.id] ?? 0) + 1) / 2) * t.loci * 2);
      genes[t.id] = Array.from({ length: t.loci * 2 }, (_, i) => ((i * high) % (t.loci * 2) < high ? 1 : 0));
      continue;
    }
    const v = t.id === "noseWidth" ? (ph.nose === "hooked" ? "straight" : ph.nose) : t.id === "noseHook" ? (ph.nose === "hooked" ? "hooked" : "plain") : ph[t.id];
    const a = String(v ?? t.alleles[0]);
    genes[t.id] = [a, a];
  }
  return { seed, genes };
}

const FOR_TEXTURE: Record<string, { F: [string, number][]; M: [string, number][] }> = {
  straight: { F: [["long", 5], ["bun", 3], ["short", 3], ["cropped", 1], ["shaved", 0.6]], M: [["short", 5], ["cropped", 3], ["long", 1.6], ["shaved", 1]] },
  wavy: { F: [["long", 5], ["bun", 3], ["short", 2.5], ["cropped", 0.8]], M: [["short", 5], ["cropped", 2], ["long", 2], ["shaved", 0.8]] },
  curly: { F: [["curly", 6], ["bun", 3], ["short", 1], ["shaved", 0.6]], M: [["curly", 5], ["cropped", 3], ["shaved", 1]] },
  coily: { F: [["afro", 4], ["locs", 4], ["bun", 2], ["cropped", 1.5], ["shaved", 1.5]], M: [["cropped", 4], ["locs", 3], ["afro", 2.5], ["shaved", 2]] },
};
const TOPS: [string, number][] = [["tee", 3], ["vest", 2], ["shirt", 3], ["coat", 2.5], ["poncho", 1.5], ["overalls", 2], ["hood", 2]];
// never blue (your camp's), red (danger), cyan (machines), ash (the dead) or gold (yours to touch)
const CLOTH: [string, number][] = [["brick", 1], ["wood", 1], ["sand", 0], ["dust", 1], ["olive", 0], ["denim", 0], ["rust", 1], ["wood", 2], ["dust", 2], ["sand", 1], ["olive", 1], ["brick", 2]];
const SUNMARKS: [string[], number][] = [[[], 9], [["line"], 2], [["dots"], 2], [["cheek"], 1.5], [["bar"], 1.5]];

export function looksFor(r: Rng, sex: "F" | "M", genome: Genome, age: number): Looks {
  const ph = express(PACK, genome), of = (l: [string, number][]) => r.weighted(l.map((x) => x[0]), l.map((x) => x[1]));
  let style = age < 13 ? r.pick(["short", "short", ph.hairTexture === "coily" || ph.hairTexture === "curly" ? "curly" : "long"]) : of(FOR_TEXTURE[String(ph.hairTexture)][sex]);
  if (sex === "M" && ph.balding === "balding" && age > 42 + r.next() * 20) style = r.chance(0.6) ? "balding" : "shaved";
  const shirt = r.pick(CLOTH), trims = CLOTH.filter((c) => c[0] !== shirt[0]);
  return {
    face: null, style,
    beard: sex === "M" && age > 19 ? r.weighted(["none", "stubble", "beard", "moustache"], [4, 3, 3, 1]) : "none",
    top: age < 13 ? r.pick(["tee", "shirt", "hood"]) : of(TOPS), shirt, trim: r.pick(trims),
    mark: age < 12 ? [] : r.weighted(SUNMARKS.map((x) => x[0]), SUNMARKS.map((x) => x[1])).slice(),
    seed: r.int(1, 9999), shape: r.weighted(["plain", "pack", "hood"], [6, 2, 1]),
  };
}

const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

function blank(id: string, name: string, sex: "F" | "M", born: number, genome: Genome, looks: Looks): Person {
  return {
    id, name, camp: "", sex, born, parents: null, genome, looks, stats: { ...zero(STATS) }, skills: zero(SKILLS), nature: zero(NATURES), past: "child", marks: [], chip: false,
    implants: [], hurt: 0, wounds: [], bite: null, sick: 0, tired: 10, strain: 12, cope: null, job: "rest", set: false, out: null, away: null, baby: null, loyal: 60, last: {}, dead: null,
  };
}

const taken = (w: World) => new Set(Object.values(w.people).map((p) => p.name));
export function newName(w: World, r: Rng, sex: "F" | "M"): string {
  const used = taken(w), free = NAMES[sex].filter((n) => !used.has(n) && !Object.values(CREW).some((c) => c.name === n));
  return free.length ? r.pick(free) : `${r.pick(NAMES[sex])} the younger`;
}

/** A number round the middle of 1 to 10. */
const middling = (r: Rng) => Math.round(clamp(2.4 + (r.next() + r.next() + r.next()) * 1.9, 1, 9));

export interface Wanted {
  camp?: string;
  age?: number;
  past?: string;
  sex?: "F" | "M";
  good?: number; // lifts everything a little: leaders are leaders for a reason
  chip?: boolean;
  name?: string;
}
/** Somebody new. */
export function makePerson(w: World, want: Wanted = {}): Person {
  const r = dice(w), sex = want.sex ?? (r.chance(0.5) ? "F" : "M"), age = want.age ?? Math.round(17 + (r.next() + r.next()) * 24);
  const id = newId(w, "p"), genome = founder(PACK, w.town, r.seed());
  const p = blank(id, want.name ?? newName(w, r, sex), sex, dayOf(w.t) - Math.round(age * 365 + r.next() * 364), genome, looksFor(r, sex, genome, age));
  const pasts = Object.keys(PASTS).filter((k) => !["about", "child", "homeborn"].includes(k));
  p.past = age < 14 ? "child" : (want.past ?? r.pick(pasts));
  for (const s of STATS) p.stats[s] = clamp(middling(r) + (PASTS[p.past].stat[s] ?? 0) + (want.good ?? 0) * (r.chance(0.6) ? 1 : 0), 1, 10);
  for (const k of SKILLS) p.skills[k] = Math.max(0, (PASTS[p.past].skill[k] ?? 0) + (r.chance(0.25) ? r.int(1, 2) : 0) + (want.good ?? 0) * (r.chance(0.3) ? 1 : 0));
  for (const n of NATURES) p.nature[n] = r.weighted([-2, -1, 0, 1, 2], [1, 3, 5, 3, 1]);
  if (r.chance(0.05)) p.marks.push("slow");
  if (r.chance(0.12)) p.marks.push(r.pick(["scarred", "survivor", "dark", "machinehater", "lucky"]));
  p.chip = want.chip ?? r.chance(0.1);
  p.camp = want.camp ?? "home";
  p.loyal = Math.round(48 + r.next() * 20);
  w.people[id] = p;
  return p;
}

/** One of the first eight, exactly as they were made by hand. */
export function firstPerson(w: World, id: string): Person {
  const c = CREW[id], f = FIRST[id], q = c.portrait;
  const looks: Looks = { face: id, style: q.style, beard: q.beard, top: q.top, shirt: q.shirt, trim: q.trim, mark: q.mark, seed: q.seed, shape: c.shape };
  const p = blank(id, c.name, q.sex, dayOf(w.t) - f.age * 365 - (hashSeed(w.seed, id) % 360), genesFrom(q.pheno, hashSeed(2187, id)), looks);
  STATS.forEach((s, i) => (p.stats[s] = f.stats[i]));
  for (const k of SKILLS) p.skills[k] = f.skills[k] ?? 0;
  NATURES.forEach((n, i) => (p.nature[n] = f.nature[i]));
  Object.assign(p, { past: f.past, marks: [...f.marks], job: f.job, camp: "home", sick: f.sick ?? 0, loyal: 80 });
  w.people[id] = p;
  return p;
}

/** A child of two people: some of each, a little of nobody, and the rest is how they're brought up. */
export function makeChild(w: World, mother: Person, other: Person): Person {
  const r = dice(w), sex = r.chance(0.5) ? "F" : "M", genome = inherit(PACK, mother.genome, other.genome, r.seed()), id = newId(w, "p");
  const p = blank(id, newName(w, r, sex), sex, dayOf(w.t), genome, { ...looksFor(r, sex, genome, 0), mark: mother.looks.mark.slice() });
  for (const s of STATS) p.stats[s] = clamp(Math.round((mother.stats[s] + other.stats[s]) / 2 + (r.next() + r.next() - 1) * 2.6), 1, 10);
  for (const n of NATURES) p.nature[n] = clamp(Math.round((mother.nature[n] + other.nature[n]) / 2 + (r.next() - 0.5) * 2.4), -2, 2);
  if ([mother, other].some((x) => hasMark(x, "slow")) && r.chance(0.5)) p.marks.push("slow");
  Object.assign(p, { parents: [mother.id, other.id], past: "homeborn", camp: mother.camp, loyal: 90 });
  w.people[id] = p;
  return p;
}

/** An implant of some kind and grade, from the dead, a shelf or a bench. */
export function makeImplant(r: Rng, kind: string, grade: 0 | 1 | 2 | 3, from: Implant["from"]): Implant {
  const k = IMPLANTS[kind];
  return { kind, make: k.makes[grade], grade, from, odd: from === "taken" ? r.chance(k.odd) : from === "bought" ? r.chance(k.odd * 0.25) : false, looked: false };
}

// --- who's here
export const everyone = (w: World) => Object.values(w.people).filter(alive);
/** Your own people, wherever they are today. */
export const ours = (w: World) => everyone(w).filter((p) => p.camp === "home");
/** Those behind the wall right now. */
/** One of the ones from the Glass Hall that walks about. */
export const isMachine = (p: Person) => p.looks.shape === "machine";
export const athome = (w: World) => ours(w).filter((p) => !p.out && !p.away);
/** How many mouths that comes to. The others find a good part of their own: gardens, snares, a line in the brook. */
export const mouths = (w: World) => athome(w).reduce((n, p) => n + (isChild(w, p) ? N.child : 1), 0) + w.home.settlers * N.settler;
export const heads = (w: World) => ours(w).length + w.home.settlers;
/** Whether somebody could be sent out: old enough, whole enough, and not already gone. */
/** The last few months of having a baby: no shovels, no trips, and nobody on the wall wants to be the one who asked. */
export const heavy = (w: World, p: Person) => !!p.baby && p.baby.due - w.t < 24 * 110;
/** Too ill, too hurt or too newly bitten to be anywhere but in bed. */
export const abed = (p: Person) => p.sick > 30 || p.hurt > 42 || !!(p.bite && !p.bite.gone && p.bite.known);
export const canGo = (w: World, p: Person) => alive(p) && p.camp === "home" && !p.out && !p.away && ageOf(w, p) >= 14 && ageOf(w, p) < 74 && p.sick < 35 && p.hurt < 60 && !(p.bite && p.bite.known && !p.bite.gone) && p.tired < 92 && !heavy(w, p);
