// People who've been got hold of: not dead, and not at home either. They're sat in somebody else's store with no laces
// in their boots, until somebody pays, or comes for them, or everybody gets tired of it.
import { dice } from "./dice";
import { die, tell } from "./lives";
import { ours } from "./people";
import type { Party, Person, World } from "./types";
import { called } from "./words";

export const heldBy = (w: World, id?: string) => ours(w).filter((p) => p.away?.why === "held" && (!id || p.away.camp === id));
/** They've got hold of one of yours. */
export function hold(w: World, p: Person, id: string) {
  const g = w.parties.find((x) => x.people.includes(p.id));
  if (g) {
    g.people = g.people.filter((x) => x !== p.id);
    if (!g.people.length) w.parties.splice(w.parties.indexOf(g), 1);
  }
  p.out = null;
  p.away = { camp: id, why: "held", since: w.t };
  w.flags[`face:${id}:${p.id}`] = 1; // they'll know them again
}
/** They come home with whoever fetched them, or on their own two feet. */
export function free(p: Person, g?: Party) {
  p.away = null;
  if (!g) return;
  p.out = g.id;
  if (!g.people.includes(p.id)) g.people.push(p.id);
}
/** The ones who didn't get back over somebody's wall. Not all of them are dead. */
export function leftThere(w: World, ids: readonly string[], camp: string) {
  const r = dice(w);
  for (const id of ids) {
    const p = w.people[id];
    if (!p || p.dead) continue;
    if (w.camps[camp].temper === "machines" || p.id === w.leader || p.camp !== "home" || !r.chance(0.45)) die(w, p, "people");
    else {
      p.hurt = Math.min(p.hurt, 58);
      hold(w, p, camp);
    }
  }
}
/** Whoever was in there comes home with this lot. */
export function fetched(w: World, g: Party, camp: string) {
  const l = heldBy(w, camp);
  for (const p of l) free(p, g);
  if (l.length) tell(w, "camp", `${called(l)}'s with us.`.replace(/ and (\S+)'s with us/, " and $1 are with us"), l[0].id);
}
