// How somebody looks today: their genes, their age and what they wear, turned into the few facts the pictures are made
// from. Hair goes grey with the years, faces fill out and then line; nothing here is decided by chance twice.
import { express } from "../lineage/genes";
import { PACK } from "../world/content";
import { ageOf } from "../world/people";
import type { Person, World } from "../world/types";
import type { Look, Stage } from "./portrait";

export const stageOf = (age: number): Stage => (age < 1.6 ? "baby" : age < 13 ? "child" : age < 27 ? "young" : age < 62 ? "adult" : "elder");

/** Everybody goes grey in their own time. */
function hairOf(p: Person, born: string, age: number): string {
  const grey = 46 + (p.looks.seed % 18), white = grey + 14 + (p.looks.seed % 9);
  return age > white ? "white" : age > grey ? "grey" : born;
}

export function lookOf(w: Pick<World, "t">, p: Person): Look {
  const pheno = express(PACK, p.genome), age = ageOf(w, p), l = p.looks;
  return {
    sex: p.sex, stage: stageOf(age), pheno, hair: hairOf(p, String(pheno.hairColour), age), style: l.style, beard: age < 19 ? "none" : l.beard, top: l.top, shirt: l.shirt, trim: l.trim,
    mark: l.mark, seed: l.seed, shape: age < 13 && l.shape !== "machine" ? "child" : l.shape, face: l.face?.startsWith("machine:") ? l.face : null,
  };
}
