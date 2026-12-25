// Going in among somebody else's people without saying who you are (bible 9.1, 10.3): to listen, to see who walks where,
// to do them harm, or to let somebody else take the blame for it. What becomes of whoever's noticed; and of any of
// theirs who end up in your yard.
import said from "../content/world/said.json";
import { isDark } from "./calendar";
import { put } from "./calls";
import { because, gossip, likeOf, robbedLately, theySuspect, uncover, worthTo } from "./camps";
import { GROUNDS } from "./content";
import { free, heldBy, hold } from "./held";
import { clamp, dice, inTurn } from "./dice";
import { die, tell } from "./lives";
import { against, canGo, learn, skill, stat, strainOn } from "./people";
import { partyPeople } from "./places";
import { teach } from "./script";
import { atCamp, turnBack } from "./trips";
import type { Call, Good, Party, Person, World } from "./types";
import { amounts, likely } from "./words";

/** What could be done while they're in there, and how much likelier each of them is to be noticed than standing still. */
const RISK = { ears: 0, rounds: 0.1, blame: 0.17, water: 0.24 };
export type Mischief = keyof typeof RISK;
/** Somebody they've sat across a table from. */
export const knownThere = (w: World, camp: string, p: Person) => !!w.flags[`face:${camp}:${p.id}`];
/** The chance nobody looks at them twice: a pleasant face, sharp ears, daylight and a crowd; and one of them, not three. */
export function passOdds(w: World, camp: string, people: Person[], what: Mischief = "ears", dark = isDark(w.t)): number {
  const c = w.camps[camp], p = people[0];
  if (!p) return 0;
  return clamp(0.74 + (stat(w, p, "charm") + stat(w, p, "senses") - 10) * 0.03 + skill(w, p, "scouting") * 0.02 - RISK[what] - (people.length - 1) * 0.12 - (people.some((q) => knownThere(w, camp, q)) ? 0.3 : 0)
    - Number(c.temper === "guards") * 0.1 - Number(robbedLately(w, c)) * 0.12 - Number(c.war != null) * 0.14 - Number(dark) * 0.16, 0.05, 0.96);
}
/** Whoever'd be looked at least. */
export const wouldPass = (w: World, camp: string, l: Person[]) => l.filter((p) => canGo(w, p) && p.id !== w.leader).sort((a, b) => passOdds(w, camp, [b]) - passOdds(w, camp, [a]) + (b.tired < 60 ? 0.05 : 0) - (a.tired < 60 ? 0.05 : 0))[0];

const toGate = atCamp.go;
atCamp.go = (w, g) => {
  const c = w.camps[g.to.id], people = partyPeople(w, g);
  if (g.why !== "listen" || c.gone || c.met < 2) {
    // whoever stands at the gate and gives a name is known by it from then on
    if (!c.gone && (g.why === "talk" || g.why === "trade")) for (const p of people) w.flags[`face:${c.id}:${p.id}`] = 1;
    return toGate(w, g);
  }
  c.last.looked = w.t;
  if (!people.length) return;
  if (c.temper === "machines") return void put(w, "listen_glass", { party: g.id, camp: c.id, where: `{a}, at ${c.name}`, who: { a: people[0].id } });
  const other = theySuspect(w, c.id), odds = Object.fromEntries((Object.keys(RISK) as Mischief[]).map((k) => [k, likely(passOdds(w, c.id, people, k))]));
  if (g.trouble !== "call" || !put(w, "listen", { party: g.id, camp: c.id, where: `{a}, in among them at ${c.name}`, who: { a: people[0].id, ...(other ? { other: other.id } : {}), ...odds } })) among(w, g, "ears");
};

/** They do it, and either nobody ever knows, or somebody does. */
export function among(w: World, g: Party, what: Mischief) {
  const c = w.camps[g.to.id], people = partyPeople(w, g), p = people[0], r = dice(w);
  if (!p) return;
  learn(p, "scouting", 0.35);
  if (what === "water" || what === "blame") against(p, { honest: -1, kind: -1 }, 3);
  if (!r.chance(passOdds(w, c.id, people, what))) return noticed(w, g, p);
  const say = (k: keyof typeof said) => (w.passing = { who: p.id, camp: null, says: inTurn(w, k, said[k] as string[]), at: w.t });
  c.knows = clamp(c.knows + 2);
  if (what === "ears") {
    if (w.flags[`raid:${c.id}`]) {
      w.flags.expecting = 1;
      say("spy_warned");
      tell(w, "warn", `They're coming over our wall tonight. ${c.name.charAt(0).toUpperCase()}${c.name.slice(1)}. ${p.name} heard them count the ladders.`, p.id);
    } else {
      const got = [uncover(w, c.id, p.id), uncover(w, c.id, p.id)].some(Boolean);
      if (!got) gossip(w, c.id, p.id);
      say(got ? "spy_ears" : "spy_little");
    }
  } else if (what === "rounds") {
    w.flags[`rounds:${c.id}`] = w.t;
    say("spy_rounds");
  } else if (what === "water") {
    c.stores.water = Math.floor(c.stores.water * 0.25);
    c.wall = clamp(c.wall - 8, 5, 100);
    c.idea = null; // nobody goes over anybody's wall with a bucket in each hand
    say("spy_water");
    tell(w, "camp", `Every tap at ${c.name} ran till there was nothing left to run. They're carrying buckets from the brook, and looking at each other.`, p.id);
  } else frame(w, c.id, theySuspect(w, c.id)?.id ?? "", p.id) && say("spy_blame");
  turnBack(w, g);
}
/** Something of somebody else's, left where it'll be found. */
export function frame(w: World, id: string, other: string, who: string | null): boolean {
  const c = w.camps[id], o = w.camps[other], r = dice(w);
  if (!c || !o || c.gone || o.gone) return false;
  c.towards[other] = clamp((c.towards[other] ?? 0) - 38, -100, 100);
  o.towards[id] = clamp((o.towards[id] ?? 0) - 14, -100, 100);
  if (c.towards[other] < -58 && c.feud[other] == null && r.chance(0.5)) {
    c.feud[other] = o.feud[id] = w.t;
    o.towards[id] = Math.min(o.towards[id], -50);
    tell(w, "camp", `There's shooting between ${c.name} and ${o.name}. It started over ${r.pick(["a scarf", "a glove", "a tin with a name on it"])}.`, who);
  }
  w.flags[`framed:${id}:${other}`] = w.t;
  return true;
}
function noticed(w: World, g: Party, p: Person) {
  const c = w.camps[g.to.id], r = dice(w);
  w.flags[`face:${c.id}:${p.id}`] = 1;
  because(w, c.id, "One of yours was in our yard", c.war != null ? -8 : -16, 0.2);
  if (r.chance(clamp(0.34 + (stat(w, p, "speed") - 5) * 0.06 + (stat(w, p, "nerve") - 5) * 0.03, 0.1, 0.8))) {
    p.hurt = clamp(p.hurt + (c.war != null ? 26 : 9));
    strainOn(p, 9);
    w.passing = { who: p.id, camp: null, says: inTurn(w, "spy_seen", said.spy_seen), at: w.t };
    return turnBack(w, g);
  }
  hold(w, p, c.id);
  if (g.people.length) turnBack(w, g);
  askFor(w, p);
}

// ------------------------------------------------------------------------------------------ whoever they've got
/** What they'd want for somebody: whatever they're shortest of, and about a week's worth of it. */
export function ransom(w: World, id: string): { good: Good; n: number } {
  const wants = (Object.keys(GROUNDS[id].wants) as Good[]).filter((g) => g !== "papers" && g !== "plm"), good = wants.sort((a, b) => worthTo(w, id, b) * w.home.stores[b] - worthTo(w, id, a) * w.home.stores[a])[0] ?? "food";
  const g = w.home.stores[good] >= 2 ? good : "food";
  return { good: g, n: Math.max(1, Math.round((likeOf(w, id) < -30 ? 34 : 24) / Math.max(0.6, worthTo(w, id, g)))) };
}
/** Whoever speaks for them gets in touch. */
export function askFor(w: World, p: Person, raid = false): Call | null {
  const id = p.away?.camp, c = id ? w.camps[id] : null;
  if (!c || c.gone) return null;
  const { good, n } = ransom(w, c.id);
  w.last[`held:${p.id}`] = w.t;
  return put(w, raid ? "held_raid" : "held", { camp: c.id, who: { a: c.leader, b: p.id, price: amounts({ [good]: n }), pays: `${good} ${n}` } });
}
/** A day in somebody else's store cupboard. */
export function daysHeld(w: World) {
  const r = dice(w);
  for (const p of heldBy(w)) {
    const c = w.camps[p.away!.camp], days = (w.t - p.away!.since) / 24;
    if (!c || c.gone) continue;
    strainOn(p, 2);
    p.hurt = clamp(p.hurt - 1.5);
    if (w.last[`held:${p.id}`] == null) askFor(w, p, true);
    else if (days > 9 && r.chance(c.war != null ? 0.05 : 0.02)) die(w, p, "people");
    else if (days > 6 && r.chance(likeOf(w, c.id) > -20 ? 0.12 : 0.04)) {
      free(p);
      tell(w, "life", `${p.name}'s at the gate, with no laces. ${c.name.charAt(0).toUpperCase()}${c.name.slice(1)} got tired of feeding somebody who wouldn't talk.`, p.id);
    } else if (w.t - w.last[`held:${p.id}`] > 24 * 8 && !w.calls.length) askFor(w, p);
  }
}

teach({
  spy: (w, c, [what]) => {
    const g = w.parties.find((x) => x.id === c.who.party);
    if (g) among(w, g, what as Mischief);
  },
  /** "frame them other": what's found at one of them says it was the other. */
  frame: (w, c, [other]) => {
    // there's always the chance somebody saw who dropped it
    const o = c.who[other] ?? other;
    if (dice(w).chance(0.86)) frame(w, c.camp!, o, c.from);
    else for (const id of [c.camp!, o]) because(w, id, "You tried to set us at each other", -22, 0.14);
  },
  /** They're paid what they asked, or as much of it as there is, and the rest's owed. */
  ransom: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who], k = w.camps[c.camp!], [good, n] = (c.who.pays ?? "food 12").split(" "), has = Math.min(Math.floor(w.home.stores[good as Good]), Number(n));
    w.home.stores[good as Good] -= has;
    k.stores[good as Good] += has;
    if (has < Number(n) * 0.7) k.owes -= 1;
    if (p) free(p);
  },
  freed: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) free(p);
  },
  /** You'll go and get them: who goes is the next thing you're asked (acts.ts). */
  fetch: () => undefined,
});
