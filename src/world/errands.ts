// What everybody does about it when nobody's told them to: who goes out in the morning and what for, what gets built,
// and the small things that get settled without you. The days go by on these rules, and the simulated players use them
// too, so leaving it to them and playing it yourself never disagree by much.
import small from "../content/world/small.json";
import { dayOf, seasonOf } from "./calendar";
import { answer } from "./calls";
import { bestDeal, likeOf, strike } from "./camps";
import { GROUNDS, KINDS, PLACE, PLACES, TIERS, YARD } from "./content";
import { dice } from "./dice";
import { POST_GIVES, bedsOf, costOf, lasts, makes, needs, start, worst } from "./home";
import { couldCome } from "./lent";
import { toStart } from "./keys";
import { apart } from "./land";
import { athome, canGo, heads, isChild, ours } from "./people";
import { hands } from "./night";
import { MORNINGS, stillThere } from "./mornings";
import { emptied } from "./places";
import { STREETS } from "./streets";
import { FIRST_GATE, reckon, send, type Going } from "./trips";
import type { Call, For, Good, P, Trouble, World } from "./types";

export interface Manner {
  care: "careful" | "careless" | "monkey";
  trouble: Trouble; // what they're told to do about it
  rand: () => number;
}
/** Where they'd go for something: the nearest place they know of, that isn't too full of them. */
export function target(w: World, g: Good | "keys", care: Manner["care"]): string | null {
  const l = PLACES.filter((p) => {
    const at = w.places[p.id], k = KINDS[p.kind];
    return (g === "keys" ? !!k.keys : k.gives.includes(g)) && at.known > 0 && at.known < 3 && !emptied(at) && !(at.known === 2 && (at.left[g as Good] ?? 0) < 4) && !w.parties.some((q) => q.to.id === p.id);
  });
  const cost = (id: string) => PLACE[id].far + (w.places[id].heard ?? KINDS[PLACE[id].kind].asleep[0] * 2) * (care === "careful" ? 28 : 10) + w.places[id].loud * 6 - (w.places[id].told && MORNINGS[w.places[id].told!.what].good === g ? 600 : 0);
  return l.sort((a, b) => cost(a.id) - cost(b.id))[0]?.id ?? null;
}
/** A morning's work. */
export function errands(w: World, how: Manner) {
  const { care, trouble, rand } = how, s = w.home.stores, day = dayOf(w.t);
  if (w.home.rations === "short" && lasts(w, "food") > 4 && lasts(w, "water") > 3) w.home.rations = "full";
  // --- groups
  const fit = () => athome(w).filter((p) => canGo(w, p) && p.tired < (care === "careful" ? 48 : 70) && p.hurt < 32 && p.id !== w.leader && !(p.job === "doctor" && athome(w).some((q) => q.sick > 40))).sort((a, b) => a.tired - b.tired);
  const wants: { g: Good | "keys"; how: number }[] = [
    { g: "water", how: 5 - lasts(w, "water") }, { g: "food", how: 6 - lasts(w, "food") }, { g: "medicine", how: (ours(w).some((p) => p.sick > 30 || p.hurt > 40) ? 7 : 2) - s.medicine }, { g: "timber", how: s.timber < 8 ? 2.2 : 0 },
    { g: "parts", how: s.parts < 8 ? 1.9 : 0 }, { g: "keys", how: day > 25 && rand() < 0.06 ? 3 : 0 }, { g: "rounds", how: s.rounds < 10 && day > 8 ? 1.2 : 0 },
  ];
  // --- somebody might still be sat in a school kitchen. Nobody has to be told twice
  const saw = w.parties.length < 1 && lasts(w, "water") > 1 ? stillThere(w) : null;
  if (saw && !saw.what.there) {
    const can = fit(), g: Going = { people: can.slice(0, 3).map((p) => p.id), to: { kind: "place", id: saw.place, at: PLACE[saw.place].stand }, why: "food", how: "quietly", trouble };
    if (can.length >= 3 && !reckon(w, g).stop) send(w, g);
  }
  wants.sort((a, b) => b.how - a.how);
  for (const x of wants) {
    if (x.how <= 0.5 || w.parties.length >= (care === "careful" ? 2 : 3)) continue;
    const can = fit(), leave = athome(w).filter((p) => !isChild(w, p)).length;
    if (can.length < 2 || leave - Math.min(3, can.length) < 3) break;
    const id = target(w, x.g, care);
    if (!id) {
      // nowhere they know of: find somewhere new, or go through the houses, a street at a time
      const to = rand() < 0.4 ? unseen(w) : null, street = to ? null : freshStreet(w);
      if (to) send(w, { people: can.slice(0, 2).map((p) => p.id), to: { kind: "spot", id: "", at: to }, why: "look", how: "quietly", trouble });
      else if (street && x.g !== "keys") send(w, { people: can.slice(0, 3).map((p) => p.id), to: { kind: "spot", id: street.name, at: street.at }, why: x.g as For, how: "as usual", trouble });
      continue;
    }
    const size = Math.min(can.length, leave - 3, (w.places[id].heard ?? 5) > 15 ? 2 : 3);
    const g: Going = { people: can.slice(0, Math.max(2, size)).map((p) => p.id), to: { kind: "place", id, at: PLACE[id].stand }, why: x.g as For, how: care === "careful" ? "as usual" : rand() < 0.4 ? "for everything" : "as usual", trouble }, r = reckon(w, g);
    if (r.stop || (care === "careful" && r.dark && x.how < 4)) continue;
    // whoever's playing might ask somebody else's along. Nobody gives a share away while your back's turned
    const along = trouble === "call" && rand() < 0.35 ? couldCome(w, g.to, g.why) : [];
    send(w, along.length ? { ...g, friend: along[Math.floor(rand() * along.length)] } : g);
  }
  // --- a key, and somewhere known that it fits. Never without being told to: only whoever's playing sends anybody to do that
  const lock = trouble === "call" && w.parties.length < 1 && rand() < 0.3 ? toStart(w) : null;
  if (lock) {
    const can = fit();
    if (can.length >= 4) send(w, { people: can.slice(0, 2).map((p) => p.id), to: { kind: "place", id: lock.id, at: lock.stand }, why: "look", how: "quietly", trouble });
  }
  // --- go and see the neighbours
  if (trouble === "call" && day > 5 && rand() < 0.16 && w.parties.length < 2) {
    const c = Object.values(w.camps).filter((q) => q.met && !q.gone && q.war == null && w.t - (q.last.talk ?? -999) > 24 * 9).sort((a, b) => likeOf(w, b.id) - likeOf(w, a.id))[0], can = fit();
    if (c && can.length >= 4) send(w, { people: can.slice(0, 2).map((p) => p.id), to: { kind: "camp", id: c.id, at: [0, 0] }, why: "talk", how: "as usual", trouble });
  }
  building(w);
  // --- outposts: somewhere that grows things, once there are people to put in one
  const works = (id: string) => !!POST_GIVES[PLACE[id]?.kind ?? ""];
  for (const t of w.home.taken) if (t.post && !t.crew && works(t.id) && w.home.settlers > 6) {
    t.crew = 3;
    w.home.settlers -= 3;
  }
  const posts = w.home.taken.filter((t) => t.post && works(t.id)).length, short = makes(w).food < needs(w).food * 1.15;
  if (day > 18 && w.home.settlers > 6 && w.parties.length < 1 && posts < (care === "monkey" ? 1 : short ? 5 : 3)) {
    const can = fit(), id = (short ? ["farm", "plots"] : ["water", "tools", "works", "farm"]).flatMap((k) => PLACES.filter((p) => p.kind === k && w.places[p.id].known > 0 && !w.places[p.id].mine).sort((a, b) => a.far - b.far)).slice(0, 1)[0]?.id;
    if (id && can.length >= 3) send(w, { people: can.slice(0, 4).map((p) => p.id), to: { kind: "place", id, at: PLACE[id].stand }, why: "take", how: "as usual", trouble });
  }
}
/** The nearest place nobody's ever been past. */
export const unseen = (w: World): P | null => PLACES.filter((p) => !w.places[p.id].known).sort((a, b) => a.far - b.far)[0]?.stand ?? null;
/** The nearest street whose houses haven't been gone through twice already. */
export const freshStreet = (w: World) => NEAR_STREETS.find((s) => (w.flags[`houses:${s.name}`] ?? 0) < 2 && !Object.values(w.camps).some((c) => apart(GROUNDS[c.id].middle, s.at) < 260)) ?? null;
const NEAR_STREETS = STREETS.filter((s) => apart(s.at, FIRST_GATE) > 90 && apart(s.at, FIRST_GATE) < 3200).sort((a, b) => apart(a.at, FIRST_GATE) - apart(b.at, FIRST_GATE));
/** Whatever's most use to build next, if nothing much is being built. */
export function building(w: World) {
  if (w.home.works.length >= 2) return;
  const y = w.home.yard, by: string[] = [], n = heads(w), day = dayOf(w.t);
  if (y.tanks < 3) by.push("tank");
  if (["autumn", "winter"].includes(seasonOf(day)) && y.glass * 4 < y.beds) by.push("glass");
  if (y.beds * 1.1 < n * 0.75 && seasonOf(day) !== "winter") by.push("bed");
  if (!y.well && day > 12) by.push("well");
  if (!w.radio && day > 6) by.push("radio");
  if (bedsOf(w) < n + 2) by.push("room:beds@church", "take@longhouse", "room:beds@longhouse");
  if (worst(w).health > 60 && w.home.wall.gate.tier < 1) by.push("wall:gate");
  if (y.beds < n) by.push("bed");
  if (lasts(w, "charge") < 12) by.push("panel");
  by.push("traps", "tower", "tank", "stove", "wall:west", "wall:north", "wall:south", "wall:east", "wall:gate", "take@longhouse", "room:clinic@longhouse", "room:store@longhouse", "room:workshop@longhouse", "room:study@longhouse");
  for (const x of by) if ((YARD as readonly string[]).includes(x) || !x.startsWith("room") || w.home.taken.some((t) => x.endsWith(t.id))) if (!costOf(w, x).stop) return void start(w, x);
}

/** The things that get settled without you, when you've said to let the days go by. */
const SMALL = new Set(small.they_see_to_it), ALWAYS = new Set(small.always);
export function isSmall(w: World, c: Call): boolean {
  if (SMALL.has(c.what)) return true;
  // a bad night they can hold by themselves
  if (c.what === "bad_night") return !!w.siege && w.siege.first < (14 + hands(w).length * 4 + w.home.settlers) * TIERS[worst(w).tier].strong ** 0.6 && worst(w).health > 42;
  return !ALWAYS.has(c.what) && w.flags[`said:${c.what}`] != null;
}
/** Somebody answers for you: the way you did last time, or the sensible thing, or whatever would have happened anyway. */
export function seeToIt(w: World, c: Call): string {
  const yours = (i: number) => c.tags[i]?.do === "board" || c.tags[i]?.do === "takewall", said = w.flags[`said:${c.what}`];
  const before = said != null && c.tags[said] && !yours(said) ? said : -1, best = c.tags.findIndex((t, i) => t.best && !yours(i)), any = c.tags.findIndex((t, i) => !yours(i) && !t.bad);
  const i = before >= 0 ? before : best >= 0 ? best : c.then ? -1 : any, word = i >= 0 ? c.tags[i].word : "";
  answer(w, c.id, i);
  return word;
}
/** The table, when you're not at it. */
export function dealFor(w: World) {
  const t = w.table;
  if (!t) return;
  const g = t.party ? w.parties.find((p) => p.id === t.party) : null;
  const mine = g ? (g.with ?? {}) : { food: Math.max(0, w.home.stores.food - heads(w) * 4), timber: Math.max(0, w.home.stores.timber - 12), parts: Math.max(0, w.home.stores.parts - 8) };
  const want: Good = lasts(w, "water") < 4 ? "water" : lasts(w, "food") < 4 ? "food" : w.home.stores.medicine < 6 ? "medicine" : "parts", d = bestDeal(w, t.camp, t.party, mine, want, t.room);
  if (d.take[want] || Object.values(d.take).some((x) => x! > 0)) strike(w, d);
  w.table = null;
}
export const inGame = (w: World): Manner => ({ care: "careful", trouble: "sort", rand: () => dice(w).next() });
