// Over another camp's wall, into where they keep it (bible 8.7: they're robbed by the same rules as anywhere else). The
// store's laid out from who they are and how well they guard it; what's on the racks is really theirs, and it's gone
// from their stores when it's gone. What matters afterwards is whether anybody saw a face.
import { hashSeed, makeRng } from "../lineage/rng";
import { dayOf, lying } from "../world/calendar";
import { because, fillFrom, likeOf, war } from "../world/camps";
import { clamp, dice } from "../world/dice";
import { addStores } from "../world/home";
import { die, tell } from "../world/lives";
import { against, learn } from "../world/people";
import { canCarry, partyPeople, type Search } from "../world/places";
import { turnBack } from "../world/trips";
import { GOODS, type Party, type World } from "../world/types";
import { amounts, cap, inWords } from "../world/words";
import { gridOf, reach, straight } from "./floor";
import { layOut, type Layout } from "./plans";
import { anOther, look, outdoors, setOut, stock } from "./rules";
import type { Inside } from "./types";

const free = (i: Inside, l: Layout, room: string) => {
  const g = gridOf(l), { far } = reach(g, [l.start], (_a, b, what) => (what === 1 || g.solid[b] ? Infinity : 1)), doors = new Set(l.doors.flatMap((d) => [d.a, d.b]));
  return i.room.flatMap((r, t) => (i.rooms[r]?.name === room && far[t] < Infinity && !doors.has(t) && !i.others.some((o) => o.at === t) ? [t] : []));
};
export function overTheWall(w: World, g: Party): Inside {
  const c = w.camps[g.to.id], r = dice(w), wary = c.last.raided != null && w.t - c.last.raided < 24 * 20, tight = c.temper === "machines" || c.temper === "guards";
  const l = layOut({ kind: "camp", floor: "keep", lock: clamp(Math.round(2 + c.wall * 0.035), 2, 7) }, 14, 12, makeRng(hashSeed(w.seed, `keep:${c.id}`)));
  const i = setOut(w, l, g, { place: c.id, camp: c.id, called: c.name, kind: "keep", want: g.why === "raid" ? "anything" : g.why, clear: false });
  const key = Object.keys(c.last).find((x) => x.startsWith("key:"));
  stock(w, i, l, fillFrom({ ...c.stores }, canCarry(w, partyPeople(w, g)) * 1.6), key ? [{ of: "key", more: { key: { id: key.slice(4), opens: r.pick(["power", "water", "sky"] as const), from: c.id } } }] : [], 0.98);
  // on their rounds: one in the yard, one among the racks, and more of them where they've been robbed before
  const onGuard = clamp(Math.round(c.people * 0.05) + (wary ? 1 : 0) + (tight ? 1 : 0) + (i.dark ? 0 : 1), 1, 4);
  for (let k = 0; k < onGuard; k++) {
    const room = k % 2 ? "the store" : "their yard", spots = free(i, l, room).filter((t) => straight(i.w, t, l.start) > 3.5);
    if (!spots.length) continue;
    const from = r.pick(spots), to = spots.slice().sort((a, b) => straight(i.w, b, from) - straight(i.w, a, from))[Math.floor(r.next() * Math.min(3, spots.length))], o = anOther(w, i, from, 1, "guard");
    o.round = [from, to];
    o.leg = 1;
    o.face = r.int(0, 3);
  }
  // and asleep in the next room. Machines don't lie down.
  if (i.dark && c.temper !== "machines") for (let k = clamp(Math.round(c.people * 0.1), 1, 4); k > 0; k--) {
    const spots = free(i, l, "the bunks");
    if (spots.length) anOther(w, i, r.pick(spots), 0, "guard");
  }
  const bunks = free(i, l, "the bunks").filter((t) => !outdoors(i, t));
  i.stairs = bunks[bunks.length - 1] ?? null;
  i.more = clamp(Math.round(c.people * 0.16), 1, 5);
  look(i, true);
  w.inside = i;
  return i;
}
/** How it went, once they're all back over it. `down`: how many of theirs were put on the floor. */
export function raided(w: World, g: Party, s: Search, spotted: readonly string[], down: number) {
  const c = w.camps[g.to.id], r = dice(w), dead = spotted.length ? Math.floor(down / 2) : 0;
  c.last.raided = w.t;
  if (s.fight) for (const id of s.fight.lost) die(w, w.people[id], "people");
  for (const p of partyPeople(w, g)) {
    learn(p, "scouting", 0.35);
    against(p, { honest: -1, brave: 1 }, 3);
  }
  for (const good of GOODS) c.stores[good] = Math.max(0, c.stores[good] - s.got[good]);
  addStores(g.got, s.got);
  g.implants.push(...s.implants);
  for (const k of s.keys) {
    delete c.last[`key:${k.id}`];
    g.keys.push(k);
    w.below.slowed += 9;
  }
  const lead = partyPeople(w, g)[0], got = amounts(s.got);
  if (spotted.length) {
    c.people = Math.max(0, c.people - dead);
    because(w, c.id, "You came over our wall", -34 - dead * 5, 0.16);
    if (likeOf(w, c.id) < -40 && c.war == null) war(w, c.id);
    w.name.hard = clamp(w.name.hard + 2, -50, 100);
    if (lead) tell(w, "camp", `They saw us. They'll know who it was. ${got ? `We got away with ${got}.` : "We came away with nothing."}${dead ? ` ${cap(inWords(dead))} of theirs won't get up.` : ""}`, lead.id);
  } else {
    w.name.quiet = clamp(w.name.quiet + 4, -50, 100);
    if (lead) tell(w, "camp", `Nobody at ${c.name} knows yet. ${got ? `${cap(got)}.` : "Nothing worth having."}${lying(w, dayOf(w.t)) ? " They'll only have to look at the snow." : ""}`, lead.id);
    if (lying(w, dayOf(w.t))) because(w, c.id, "There were footprints. They went to your gate", -30, 0.15);
    else if (r.chance(down ? 0.75 : 0.3)) because(w, c.id, down ? "Somebody came over the wall, and two of ours woke up on the floor" : "Things went missing, the week you came by", -12);
    else for (const o of Object.keys(c.towards)) if (r.chance(0.25)) c.towards[o] = clamp(c.towards[o] - 12, -100, 100); // they blame somebody
  }
  turnBack(w, g);
}
