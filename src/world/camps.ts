// The other camps: what they think of you and why, what they'll give for what, what they promise and what they're up
// to. Each one eats, drinks, quarrels and plans whether or not you're looking.
import { dayOf, isDark, lying, seasonOf } from "./calendar";
import { put } from "./calls";
import { CAMP_IDS, GROUNDS, N, PLACE, type Someone } from "./content";
import { clamp, dice, sum, whole } from "./dice";
import { battle } from "./fights";
import { fetched, leftThere } from "./held";
import { addStores, mood, weigh } from "./home";
import { giveKey, keysOf, takeKey } from "./keys";
import { die, tell } from "./lives";
import { GOOD, hands, raided } from "./night";
import { able, against, ageOf, athome, canGo, heads, learn, makePerson, ours, stat } from "./people";
import { best, canCarry, partyPeople, quiet, whereIs } from "./places";
import { ourOwn, teach } from "./script";
import { bond } from "./ties";
import { atCamp, smoke, turnBack } from "./trips";
import { GOODS, NATURES, type Camp, type Good, type Pact, type Party, type Person, type Stores, type Table, type Tell, type Temper, type World } from "./types";
import { CALLED, amounts, cap, inWords, isAre, likely, roughly } from "./words";
import voices from "../content/world/voices.json";

interface Sort {
  base: number; // how they take to strangers
  raids: number; // how easily they come over a wall for something, a day
  grows: number; // food for each of them a day, over what they eat, in a fair season
  fame: { quiet: number; hard: number; kind: number; word: number };
  asks: number; // how hard they bargain
}
export const SORTS: Record<Temper, Sort> = {
  holdouts: { base: -8, raids: 0.004, grows: -0.1, fame: { quiet: 0.1, hard: -0.15, kind: 0, word: 0.3 }, asks: 1.12 },
  boats: { base: 4, raids: 0.004, grows: 0.05, fame: { quiet: 0.1, hard: 0, kind: 0.35, word: 0.3 }, asks: 1 },
  guards: { base: -4, raids: 0.016, grows: -0.04, fame: { quiet: 0, hard: 0.3, kind: -0.05, word: 0.25 }, asks: 1.05 },
  gang: { base: 0, raids: 0.032, grows: 0.02, fame: { quiet: 0.15, hard: 0.25, kind: -0.1, word: 0.05 }, asks: 1.22 },
  believers: { base: 10, raids: 0.002, grows: 0.1, fame: { quiet: 0, hard: -0.25, kind: 0.35, word: 0.2 }, asks: 0.94 },
  machines: { base: 24, raids: 0, grows: 0.08, fame: { quiet: 0, hard: 0, kind: 0.05, word: 0.05 }, asks: 0.72 },
  rest: { base: 0, raids: 0, grows: 0, fame: { quiet: 0, hard: 0, kind: 0, word: 0 }, asks: 1 },
};

export function someone(w: World, camp: string, s: Someone, good: number): Person {
  const p = makePerson(w, { camp, name: s.name, sex: s.sex, age: s.age, past: s.past, good, chip: !!s.chip });
  NATURES.forEach((n, i) => (p.nature[n] = s.nature[i]));
  if (s.machine) p.looks = { ...p.looks, face: `machine:${s.name.toLowerCase()}`, shape: "machine", mark: [] };
  p.marks = p.marks.filter((m) => m !== "slow");
  return p;
}
/** Everyone who's out there on the first day. Nobody knows about any of them yet. */
export function neighbours(w: World): Record<string, Camp> {
  const out: Record<string, Camp> = {};
  for (const id of CAMP_IDS) {
    const g = GROUNDS[id], lead = someone(w, id, g.leader, 1.4), seconds = g.seconds.map((s) => someone(w, id, s, 0.7));
    out[id] = {
      id, temper: g.temper, name: g.name, met: 0, since: 0, people: g.people, leader: lead.id, seconds: seconds.map((p) => p.id), stores: { ...g.stores }, wall: g.wall, reasons: [], towards: { ...g.towards }, pacts: [], war: null, feud: {},
      owes: 0, knows: 0, held: g.held, idea: null, uncovered: [], gone: null, last: {}, ...(g.keys ? { keys: g.keys.map((opens, k) => ({ id: `${id}${k}`, opens, from: id })) } : {}),
    };
  }
  return out;
}

/** What they think of you, and every reason why. */
export function opinion(w: World, id: string): { is: number; why: { why: string; worth: number }[] } {
  const c = w.camps[id], s = SORTS[c.temper], why: { why: string; worth: number }[] = [];
  const add = (t: string, worth: number) => Math.abs(worth) >= 1 && why.push({ why: t, worth: Math.round(worth) });
  add(s.base > 0 ? "They like the look of you" : "They don't take to strangers", s.base);
  add(w.name.kind > 0 ? "You look after people" : "You turn people away", w.name.kind * s.fame.kind);
  add("People say you can handle yourselves", w.name.hard * s.fame.hard);
  add(w.name.word >= 0 ? "You keep your word" : "Your word's no good", w.name.word * s.fame.word);
  add("Nobody's ever heard you coming", w.name.quiet * s.fame.quiet);
  for (const [o, since] of Object.entries(c.feud)) if (since != null && w.camps[o]?.pacts.length) add(`You're friends with ${w.camps[o].name}`, -14);
  if (c.war != null) add("There's blood between you", -30);
  for (const p of c.pacts) add({ peace: "You've promised each other quiet", trade: "The cart comes every week", defence: "You'd come if they called", together: "You're in this together" }[p.kind], { peace: 6, trade: 8, defence: 12, together: 16 }[p.kind]);
  for (const x of c.reasons) add(x.why, x.worth);
  return { is: clamp(Math.round(sum(why.map((x) => x.worth))), -100, 100), why: why.sort((a, b) => Math.abs(b.worth) - Math.abs(a.worth)) };
}
export const likeOf = (w: World, id: string) => opinion(w, id).is;
/** In a word or two, how they stand with you. */
export const standing = (w: World, id: string) => {
  const c = w.camps[id], v = likeOf(w, id);
  return c.war != null ? "at war with us" : v < -45 ? "hate us" : v < -18 ? "don't trust us" : v < 12 ? "wary" : v < 32 ? "easy with us" : v < 58 ? "friendly" : "as good as family";
};
/** ...said as a sentence: "They're wary.", "They don't trust us." */
export const theyAre = (w: World, id: string) => {
  const s = standing(w, id);
  return /^(don't|hate)/.test(s) ? `They ${s}.` : `They're ${s}.`;
};
/** The two sides of a quarrel, once it's done. */
function madeUp(w: World, a: string, b: string) {
  delete w.camps[a]?.feud[b];
  delete w.camps[b]?.feud[a];
}
export function because(w: World, id: string, why: string, worth: number, fades = Math.max(0.1, Math.abs(worth) / 70)) {
  const c = w.camps[id], had = c.reasons.find((x) => x.why === why);
  if (had) had.worth = clamp(had.worth + worth * 0.7, -60, 60);
  else c.reasons.push({ why, worth, fades });
}

// ------------------------------------------------------------------------------------------ what things are worth
export const WORTH: Record<Good, number> = { food: 1, water: 1, medicine: 4.2, timber: 0.7, charge: 1.5, rounds: 1.1, parts: 1.6, filters: 1.8, plm: 4, papers: 6 };
export const KEY_WORTH = 60;
/** Some neighbours would sooner have an answer than anything in a bag. Each can be given once, and it's kept. */
export const TELLS: Record<Tell, { name: string; worth: number; seen: number; helped: number }> = {
  heads: { name: "How many we are", worth: 12, seen: 8, helped: 4 },
  names: { name: "Everybody's names", worth: 24, seen: 10, helped: 5 },
  watch: { name: "When the watch changes", worth: 40, seen: 14, helped: 8 },
};
export const tellable = (w: World, id: string): Tell[] => (w.camps[id].temper === "machines" ? (Object.keys(TELLS) as Tell[]).filter((k) => !w.flags[`gave${k}`]) : []);
const NEEDS: Record<Good, number> = { food: 5, water: 5, medicine: 0.5, timber: 1.2, charge: 1, rounds: 1.5, parts: 1, filters: 0.6, plm: 0.4, papers: 0.15 };
/** What one of something is worth to them today: what it is, how much they need it, and how little of it they have. */
export function worthTo(w: World, id: string, g: Good): number {
  const c = w.camps[id], gr = GROUNDS[id], want = gr.wants[g] ?? 0, has = gr.has[g] ?? 0, need = NEEDS[g] * c.people * (want ? 1 + want * 0.25 : 0.7);
  if (c.temper === "machines" && (g === "food" || g === "water")) return WORTH[g] * 0.45;
  if (c.temper === "machines" && g === "medicine") return WORTH[g] * 0.7;
  // everybody's heard what a thing fetches down the road, so it's never worth nothing, and never more than twice what it is
  const much = (0.72 + want * 0.32) * (has ? 1 - has * 0.13 : 1) * Math.sqrt((need + 4) / (c.stores[g] + need * 0.25 + 4));
  return WORTH[g] * clamp(much ** 0.62, 0.6, 1.9);
}
/** How much they'd let go of: never the last of anything they need. */
export const spare = (w: World, id: string, g: Good) => Math.max(0, Math.floor(w.camps[id].stores[g] - w.camps[id].people * ({ food: 1.6, water: 1.6, medicine: 0.08 }[g as string] ?? 0.05)));

export interface Weighed {
  ratio: number; // what you give over what they'd want for what you take
  is: "nothing" | "insult" | "more" | "nearly" | "yes" | "over";
  says: string;
}
export function weighTable(w: World, t: Table): Weighed {
  const c = w.camps[t.camp], like = likeOf(w, t.camp), who = t.party ? partyPeople(w, w.parties.find((g) => g.id === t.party)!) : athome(w).filter((p) => ageOf(w, p) > 14);
  const talker = who.length ? best(who, (p) => able(w, p, "charm", "bargaining")) : null, tongue = talker ? able(w, talker, "charm", "bargaining") : 3;
  const give = sum(GOODS.map((g) => (t.give[g] ?? 0) * worthTo(w, t.camp, g))) + t.keys.length * KEY_WORTH * (c.temper === "machines" ? 1.7 : 0.6) + sum((t.told ?? []).map((k) => TELLS[k].worth));
  const ask = SORTS[c.temper].asks * clamp(1.3 - like * 0.005 - (tongue - 5) * 0.022 - (c.pacts.some((p) => p.kind === "trade" || p.kind === "together") ? 0.12 : 0), 0.68, 1.7);
  const take = (sum(GOODS.map((g) => (t.take[g] ?? 0) * worthTo(w, t.camp, g))) + (t.after?.length ?? 0) * KEY_WORTH * 1.5) * ask, ratio = take > 0 ? give / take : give > 0 ? 9 : 0;
  const is = give <= 0 && take <= 0 ? "nothing" : ratio < 0.55 ? "insult" : ratio < 0.86 ? "more" : ratio < 1 ? "nearly" : ratio < 1.45 ? "yes" : "over";
  return { ratio, is, says: say(c.temper, is, dice({ dice: Math.floor(give * 7 + take * 13 + w.t) })) };
}
type Said = Record<string, string[]>;
const V = voices as unknown as Record<string, Record<string, Said | string[]>>;
const say = (temper: Temper, is: string, r: ReturnType<typeof dice>) => r.pick((V[temper].table as Said)[is] ?? [""]);
export function voice(w: World, id: string, what: string): string {
  const c = w.camps[id], l = V[c.temper][what] as string[] | undefined;
  return l ? dice(w).pick(l) : "";
}
/** There's nothing here they'd take for it. What they'd take instead, in their own words. */
export function wouldDo(w: World, t: Table): string {
  const l = V[w.camps[t.camp].temper].table as Said, left = tellable(w, t.camp).length > (t.told?.length ?? 0);
  const want = GOODS.filter((g) => g !== "plm").sort((a, b) => worthTo(w, t.camp, b) / WORTH[b] - worthTo(w, t.camp, a) / WORTH[a])[0];
  return dice({ dice: Math.floor(w.t * 3 + 11) }).pick(left ? l.tell : l.empty).replace("{good}", CALLED[want]).replace("{Good}", cap(CALLED[want]));
}
/** What would tip it: more of something you've got that they want, or less of what you're after. */
export function fillGap(w: World, t: Table, mine: Partial<Stores>): Table {
  const out: Table = { ...t, give: { ...t.give }, take: { ...t.take } }, order = GOODS.filter((g) => (mine[g] ?? 0) - (out.give[g] ?? 0) >= 1).sort((a, b) => worthTo(w, t.camp, b) / WORTH[b] - worthTo(w, t.camp, a) / WORTH[a]);
  for (let i = 0; i < 400; i++) {
    const x = weighTable(w, out).ratio;
    if (x >= 1) return out;
    const g = order.find((k) => (mine[k] ?? 0) - (out.give[k] ?? 0) >= 1 && !(k in out.take && out.take[k]! > 0));
    if (g) out.give[g] = (out.give[g] ?? 0) + 1;
    else {
      const k = GOODS.filter((q) => (out.take[q] ?? 0) > 0).sort((a, b) => worthTo(w, t.camp, b) - worthTo(w, t.camp, a))[0];
      if (!k) return out;
      out.take[k]!--;
    }
  }
  return out;
}
/** Shake on it. */
export function strike(w: World, t: Table): boolean {
  const x = weighTable(w, t), c = w.camps[t.camp], g = t.party ? w.parties.find((q) => q.id === t.party) : null, r = dice(w);
  if (x.ratio < 1 || (t.party && !g)) return false;
  const mine = g ? (g.with ?? {}) : w.home.stores, to = g ? g.got : w.home.stores;
  if (GOODS.some((k) => (t.give[k] ?? 0) > ((mine as Partial<Stores>)[k] ?? 0) + 0.5 || (t.take[k] ?? 0) > spare(w, t.camp, k) + 0.5) || weigh(t.take) > t.room + 0.5) return false;
  const giving = weigh(t.give) + t.keys.length + (t.told?.length ?? 0) > 0, taking = weigh(t.take) + (t.after?.length ?? 0) > 0;
  addStores(mine as Stores, t.give, -1);
  addStores(c.stores, t.give);
  addStores(c.stores, t.take, -1);
  let short = 0;
  for (const k of GOODS) {
    let n = t.take[k] ?? 0;
    if (k === "medicine" && c.temper === "gang" && n > 0) {
      short = Math.round(n * (0.25 + r.next() * 0.3));
      n -= short;
    }
    to[k] += n;
  }
  if (short) {
    w.flags.chalk = (w.flags.chalk ?? 0) + short;
    w.last.chalk = w.t;
  }
  for (const id of t.keys) {
    const i = w.home.keys.findIndex((k) => k.id === id);
    if (i < 0) continue;
    giveKey(w, c, w.home.keys.splice(i, 1)[0]);
  }
  for (const id of t.after ?? []) {
    const k = takeKey(w, c, id);
    if (k) (g ? g.keys : w.home.keys).push(k);
  }
  for (const k of t.told ?? []) {
    w.flags[`gave${k}`] = w.t;
    w.below.helped += TELLS[k].helped;
    w.below.seen = clamp(w.below.seen + TELLS[k].seen);
  }
  if (c.temper === "machines") {
    w.below.helped += (t.give.papers ?? 0) * 0.8 + (t.give.parts ?? 0) * 0.02;
    w.below.seen = clamp(w.below.seen + (t.give.papers ?? 0) * 4 + 1);
  }
  if (giving && !taking) because(w, t.camp, "You gave, and asked for nothing", clamp(weigh(t.give) * 0.5 + t.keys.length * 10, 2, 16));
  else because(w, t.camp, x.ratio > 1.4 ? "You're generous" : "You trade fairly", x.ratio > 1.4 ? 5 : 2.6);
  const who = g ? partyPeople(w, g) : athome(w).filter((p) => ageOf(w, p) > 14);
  if (who.length) learn(best(who, (p) => able(w, p, "charm", "bargaining")), "bargaining", 0.4);
  c.last.trade = w.t;
  c.knows = clamp(c.knows + 3);
  w.flags.trades = (w.flags.trades ?? 0) + 1;
  return true;
}
/** A deal somebody would strike for you: what you asked for, for what they have with them. */
export function bestDeal(w: World, id: string, party: string | null, mine: Partial<Stores>, want: Good | null, room: number): Table {
  const t: Table = { camp: id, party, room, give: {}, take: {}, keys: [] }, has = GROUNDS[id].has, order = GOODS.filter((g) => spare(w, id, g) > 0 && g !== "plm" && !(mine[g] ?? 0)).sort((a, b) => (b === want ? 99 : (has[b] ?? 0)) - (a === want ? 99 : (has[a] ?? 0)));
  for (const g of GOODS) if (mine[g]) t.give[g] = Math.floor(mine[g]!);
  for (const g of order) {
    const most = Math.min(spare(w, id, g), Math.floor((room - weigh(t.take)) / N.heavy[g]));
    let n = 0;
    while (n < most) {
      t.take[g] = n + 1;
      if (weighTable(w, t).ratio < 1.02) break;
      n++;
    }
    t.take[g] = n;
    if (n < most) break;
  }
  return t;
}

// ------------------------------------------------------------------------------------------ at their gate
export function meetCamp(w: World, id: string) {
  const c = w.camps[id];
  if (c.met === 2) return;
  c.met = 2;
  c.since = w.t;
}
atCamp.go = (w, g) => {
  const c = w.camps[g.to.id], people = partyPeople(w, g), lead = people[0];
  if (c.gone) {
    tell(w, "camp", `${lead.name}, from ${c.name}: there's nobody here. The door's open. The kettle's still on its hook.`, lead.id);
    addStores(g.got, fillFrom(c.stores, canCarry(w, people)));
    return;
  }
  const where = `{a}, outside ${c.name}`;
  if (g.why === "raid") {
    if (put(w, "raid_look", { party: g.id, camp: c.id, where, who: { a: lead.id, about: roughly(c.people), creeps: likely(sneakOdds(w, g)), runs: likely(stormOdds(w, g)) } })) return;
  }
  if (g.why === "look") {
    learn(lead, "scouting", 0.3);
    c.knows = clamp(c.knows + 1);
    if (!c.met) c.met = 1;
    c.last.looked = w.t;
    tell(w, "camp", `${lead.name} has been watching ${c.name}. ${cap(roughly(c.people))} people. ${c.wall > 70 ? "Good wall." : c.wall > 45 ? "A wall, of a sort." : "Hardly a wall at all."} ${c.stores.food > c.people * 4 ? "They're eating." : "They're thin."}`, lead.id);
    return;
  }
  if (c.met < 2) {
    meetCamp(w, c.id);
    if (put(w, `meet_${c.id}`, { camp: c.id, party: g.id, where: `{a}, outside ${c.name}`, who: { a: lead.id, b: c.leader } })) return;
  }
  if (c.war != null && g.why !== "talk") {
    tell(w, "camp", `They shot at us before we'd said a word. ${c.name[0].toUpperCase() + c.name.slice(1)} haven't forgotten.`, lead.id);
    return turnBack(w, g);
  }
  if (g.why === "trade") {
    const room = canCarry(w, people);
    if (g.trouble === "call") w.table = { camp: c.id, party: g.id, room, give: {}, take: {}, keys: [] };
    else {
      const t = bestDeal(w, c.id, g.id, g.with ?? {}, (g.papers[0] as Good) ?? null, room);
      strike(w, t);
    }
    return;
  }
  talkAt(w, c.id, g);
};
/** What comes out of somebody's stores with this much room to carry it: light and dear first, a third of what there is
 *  of each at most, and no one thing filling the bags, so it's the guards you go to for rounds and the machines for
 *  charge. Whatever room's left after that goes on food. */
export const fillFrom = (s: Stores, room: number) => {
  const out: Partial<Stores> = {}, all = room, take = (g: Good, most: number) => {
    const n = Math.min(Math.floor(s[g]), Math.floor(Math.min(room, most) / N.heavy[g]));
    if (n <= 0) return;
    out[g] = (out[g] ?? 0) + n;
    s[g] -= n;
    room -= n * N.heavy[g];
  };
  for (const g of GOODS.slice().sort((a, b) => WORTH[b] / N.heavy[b] - WORTH[a] / N.heavy[a])) take(g, Math.min(all * 0.3, Math.ceil(s[g] / 3) * N.heavy[g]));
  for (const g of ["food", "medicine", "water", "parts", "charge", "filters", "rounds", "timber"] as Good[]) take(g, room);
  return out;
};
/** Sit down with whoever speaks for them. Two or three things can be said in a visit, no more. */
export function talkAt(w: World, id: string, g: Party | null) {
  const c = w.camps[id], lead = g ? partyPeople(w, g)[0] : w.people[w.leader], like = likeOf(w, id), x = put(w, "talk", { camp: id, party: g?.id, where: g ? `${cap(c.name)}` : `${cap(c.name)}, on the radio`, who: { b: c.leader, ...(lead ? { a: lead.id } : {}) } });
  if (!x) return;
  x.from = c.leader;
  x.says = voice(w, id, c.war != null ? "war" : like < -15 ? "cold" : like < 30 ? "cool" : "warm");
  c.last.talk = w.t;
  // over the radio you can ask, and you can lean on them. Anything that needs a hand shaken needs somebody there
  const keep = x.tags.filter((t) => t.do !== "gohome" && (g || SAID.test(t.do)));
  if (!g && canGoAt(w)) keep.push({ icon: "walk", word: "Send somebody over", says: "it's better said to their face", do: "envoy" });
  x.tags = [...keep.slice(0, 4), ...x.tags.filter((t) => t.do === "gohome")];
}
const SAID = /^(favour|gossip|leverage)$/, canGoAt = (w: World) => athome(w).some((p) => canGo(w, p) && p.id !== w.leader);

// ------------------------------------------------------------------------------------------ taking it instead
export const robbedLately = (w: World, c: Camp) => c.last.raided != null && w.t - c.last.raided < 24 * 20;
/** How many of theirs are up and about on guard: more by day, more where they're careful, and one more once they've been robbed. */
export const guardsOn = (w: World, c: Camp, dark: boolean) => clamp(Math.round(c.people * 0.05) + Number(robbedLately(w, c)) + Number(c.temper === "machines" || c.temper === "guards") + Number(!dark), 1, 4);
/** The chance of getting in and out unseen: what a few hundred goes at it on the floor itself came to (tools/world/raids.ts), a shade worse. */
/** Who they'd most like it to have been: whoever they can't stand, out of the ones you know. */
/** Somebody over there got a look at whoever you'd borrowed, and knew the face. True if that's the only face they saw. */
export function knewThem(w: World, g: Party, spotted: readonly string[]): boolean {
  const f = g.friend, c = w.camps[g.to.id], o = f && w.camps[f.camp];
  if (!f || !o || !spotted.includes(f.who)) return false;
  const only = spotted.every((id) => id === f.who);
  c.towards[o.id] = clamp((c.towards[o.id] ?? 0) - (only ? 45 : 30), -100, 100);
  o.towards[c.id] = clamp((o.towards[c.id] ?? 0) - 15, -100, 100);
  if (only) because(w, o.id, `They knew ${w.people[f.who].name}, over at ${c.name}`, -6);
  return only;
}
export const theySuspect = (w: World, id: string): Camp | undefined => Object.values(w.camps).filter((o) => o.id !== id && !o.gone && o.met === 2 && o.temper !== "machines").sort((a, b) => (w.camps[id].towards[a.id] ?? 0) - (w.camps[id].towards[b.id] ?? 0))[0];
/** Out and clear, with nobody the wiser, and something in a pocket that belongs to somebody else. */
export function clearOf(w: World, g: Party) {
  const lead = partyPeople(w, g)[0], other = theySuspect(w, g.to.id);
  if (lead && other && g.trouble === "call" && w.camps[g.to.id].temper !== "machines" && !w.calls.length && dice(w).chance(0.55)) put(w, "scarf", { party: g.id, camp: g.to.id, who: { a: lead.id, other: other.id } });
}
/** Somebody's stood in their yard with a crate and counted, and not so long ago that they'll have changed it. */
export const knowRounds = (w: World, id: string) => w.flags[`rounds:${id}`] != null && w.t - w.flags[`rounds:${id}`] < 24 * 20 && !(w.camps[id].last.raided != null && w.camps[id].last.raided > w.flags[`rounds:${id}`]);
export const sneakOdds = (w: World, g: Party) => {
  const c = w.camps[g.to.id], n = guardsOn(w, c, isDark(w.t));
  return clamp(0.9 - n * 0.1 - n * n * 0.015 + (knowRounds(w, c.id) ? 0.14 : 0) + (quiet(w, partyPeople(w, g), "quietly") - 4) * 0.05, 0.04, 0.9);
};
const powerOf = (w: World, people: Person[]) => sum(people.map((p) => 1 + Math.max(able(w, p, "strength", "fighting"), w.home.stores.rounds > 6 ? able(w, p, "senses", "shooting") * 1.15 : 0) * 0.24));
export const stormOdds = (w: World, g: Party) => {
  const c = w.camps[g.to.id];
  return clamp(0.5 + (powerOf(w, partyPeople(w, g)) - Math.max(3, c.people * 0.42) * (1 + (GOOD[c.temper] ?? 2) * 0.16) * (1 + c.wall * 0.006)) * 0.045, 0.02, 0.95);
};
export function rob(w: World, g: Party) {
  const c = w.camps[g.to.id], people = partyPeople(w, g), r = dice(w), worked = r.chance(sneakOdds(w, g));
  c.last.raided = w.t;
  for (const p of people) {
    learn(p, "scouting", 0.35);
    against(p, { honest: -1, brave: 1 }, 3);
  }
  if (worked) {
    fetched(w, g, c.id);
    const got = fillFrom(c.stores, canCarry(w, people) * 0.85);
    addStores(g.got, got);
    const k = r.chance(0.6) ? takeKey(w, c, keysOf(c)[0]?.id ?? "") : null;
    if (k) g.keys.push(k);
    w.name.quiet = clamp(w.name.quiet + 4, -50, 100);
    tell(w, "camp", `Nobody at ${c.name} knows yet. ${cap(amounts(got) || "Nothing worth having")}.${lying(w, dayOf(w.t)) ? " They'll only have to look at the snow." : ""}`, people[0].id);
    if (lying(w, dayOf(w.t))) because(w, c.id, "There were footprints. They went to your gate", -30, 0.15);
    else if (r.chance(0.3)) because(w, c.id, "Things went missing, the week you came by", -12);
    else for (const o of Object.keys(c.towards)) if (r.chance(0.25)) c.towards[o] = clamp(c.towards[o] - 12, -100, 100); // they blame somebody
    clearOf(w, g);
  } else caughtAt(w, g, 0.5);
}
function caughtAt(w: World, g: Party, share: number) {
  const c = w.camps[g.to.id], people = partyPeople(w, g), f = battle(w, people, { n: Math.max(2, Math.round(c.people * 0.24 * share * 2)), good: GOOD[c.temper] ?? 2, nerve: 0.5 }, { held: 0 });
  knewThem(w, g, g.people);
  leftThere(w, f.lost, c.id);
  c.people = Math.max(0, c.people - f.killed);
  because(w, c.id, "You came over our wall", -34 - f.killed * 4, 0.16);
  if (likeOf(w, c.id) < -40 && c.war == null) war(w, c.id);
  w.name.hard = clamp(w.name.hard + 2, -50, 100);
  const left = partyPeople(w, g);
  tell(w, "camp", `They were waiting. ${f.killed ? `${cap(inWords(f.killed))} of theirs ${f.killed > 1 ? "are" : "is"} dead. ` : ""}${left.length ? "We're coming home, and quickly." : ""}`, left[0]?.id ?? null);
  turnBack(w, g);
}
export function storm(w: World, g: Party) {
  const c = w.camps[g.to.id], people = partyPeople(w, g), wall = c.wall, friends = Object.values(w.camps).filter((o) => o.id !== c.id && !o.gone && o.pacts.some((p) => p.kind === "defence" || p.kind === "together") && (o.towards[c.id] ?? 0) < 10);
  const theirs = Math.max(2, Math.round(c.people * 0.42)), f = battle(w, people, { n: theirs, good: (GOOD[c.temper] ?? 2) * (1 + wall * 0.004), nerve: 0.55 }, { held: 0.05, settlers: friends.length * 3 });
  c.last.raided = w.t;
  knewThem(w, g, g.people);
  leftThere(w, f.lost, c.id);
  c.people = Math.max(0, c.people - f.killed);
  w.name.hard = clamp(w.name.hard + 7, -50, 100);
  w.name.kind = clamp(w.name.kind - 5, -50, 100);
  for (const p of partyPeople(w, g)) against(p, { kind: -1.4, brave: 1.4 }, 5);
  for (const o of Object.values(w.camps)) if (o.id !== c.id && !o.gone && o.met) because(w, o.id, `What you did to ${c.name}`, (c.towards[o.id] ?? 0) > 15 ? -24 : (o.towards[c.id] ?? 0) < -30 ? 14 : -7);
  if (!f.won) {
    because(w, c.id, "You came with guns", -45, 0.14);
    war(w, c.id);
    tell(w, "camp", `We couldn't get in. ${f.lost.length ? "Not all of us are coming home." : "All of us are coming home. Just about."}`, partyPeople(w, g)[0]?.id ?? null);
    return turnBack(w, g);
  }
  fetched(w, g, c.id);
  const lead = partyPeople(w, g)[0];
  if (lead) put(w, "taken_camp", { party: g.id, camp: c.id, where: `{a}, inside ${c.name}`, who: { a: lead.id, n: String(c.people) } });
}
export function war(w: World, id: string) {
  const c = w.camps[id];
  if (c.war != null) return;
  c.war = w.t;
  c.pacts = [];
  c.last.war = w.t;
}
export const promise = (w: World, id: string, kind: Pact["kind"]) => {
  const c = w.camps[id];
  if (!c.pacts.some((p) => p.kind === kind)) c.pacts.push({ kind, since: w.t });
  if (kind === "peace") c.war = null;
};
/** Nobody's there any more. */
export function gone(w: World, id: string, how: string) {
  const c = w.camps[id], r = dice(w);
  if (c.gone) return;
  c.gone = { at: w.t, how };
  // nobody's as finished as they look (grudges.ts)
  if (c.temper !== "machines" && (how === "us" || how === "burned")) w.flags[`grudge:${id}`] = w.t;
  if (c.temper !== "machines" && how === "dead" && c.met === 2) w.flags[`fell:${id}`] = w.t;
  c.pacts = [];
  c.war = null;
  for (const o of Object.values(w.camps)) delete o.feud[id];
  for (const p of ours(w)) if (p.away?.camp === id) {
    if (r.chance(0.7)) {
      p.away = null;
      tell(w, "life", `${p.name} walked back in at the gate, on their own, from ${c.name}.`, p.id);
    } else die(w, p, "outside");
  }
  if (how === "dead" && c.temper !== "machines") w.dead.follow += Math.round(c.people * 0.8);
  if (w.coalition && c.pacts.some((p) => p.kind === "together")) mood(w, `${cap(c.name)} is gone`, -8);
  if (c.met) put(w, how === "dead" ? "camp_fell" : how === "us" ? "camp_ended" : "camp_left", { camp: id, who: { n: String(Math.max(2, Math.round(c.people * 0.35))) } });
  c.people = 0;
}

// ------------------------------------------------------------------------------------------ a day in the other camps
export function daysCamps(w: World) {
  const r = dice(w), day = dayOf(w.t), season = { spring: 0.02, summer: 0.12, autumn: 0.08, winter: -0.09 }[seasonOf(day)];
  for (const c of Object.values(w.camps)) {
    if (c.gone) continue;
    const s = SORTS[c.temper], g = GROUNDS[c.id];
    for (const x of c.reasons) x.worth -= Math.sign(x.worth) * Math.min(Math.abs(x.worth), x.fades * (x.worth < 0 && w.people[c.leader]?.nature.loyal > 0 ? 0.8 : 1));
    c.reasons = c.reasons.filter((x) => Math.abs(x.worth) > 0.5);
    // --- they live
    const ate = c.temper === "machines" ? 0 : c.people * (s.grows + season + (r.next() - 0.5) * 0.24);
    c.stores.food = clamp(c.stores.food + ate, 0, c.people * 14 + 40);
    c.stores.water = clamp(c.stores.water + c.people * ((g.wants.water ? -0.05 : 0.04) + (r.next() - 0.45) * 0.2), 0, c.people * 14 + 40);
    c.stores.medicine = clamp(c.stores.medicine + (g.has.medicine ? 0.35 : -0.12), 0, 60);
    for (const k of ["parts", "charge", "timber", "rounds", "filters"] as Good[]) c.stores[k] = clamp(c.stores[k] + ((g.has[k] ?? 0) - (g.wants[k] ?? 0) * 0.5) * 0.35 * r.next() + (c.stores[k] < 5 ? 0.3 : 0), 0, 260);
    if (g.has.plm) c.stores.plm = clamp(c.stores.plm + 0.6, 0, 80);
    c.wall = clamp(c.wall + 0.35 - (r.chance(0.07) ? r.next() * 9 * (1 + (c.held > 90 ? -1 : 0)) : 0), 5, 100);
    if (c.stores.food <= 0 || (c.stores.water <= 0 && c.temper !== "machines")) {
      c.last.hungry ??= w.t;
      if (r.chance(0.22)) c.people = Math.max(0, c.people - whole(r, c.people * 0.03));
    } else {
      delete c.last.hungry;
      if (c.temper !== "machines" && r.chance(c.people < g.people ? 0.045 : 0.012)) c.people += 1;
    }
    // the wall gives way sooner or later for somebody
    if (c.temper !== "machines" && r.chance(0.00004 * (110 - c.wall) * [0.8, 1, 1.3][w.hard] + (c.people < 9 ? 0.002 : 0))) {
      const lost = Math.round(c.people * (0.15 + r.next() * 0.35));
      c.people -= lost;
      c.wall = Math.max(5, c.wall - 30);
      because(w, c.id, "They've other things on their minds", 1, 0.2);
      if (c.met && c.people >= 6) tell(w, "camp", `They got in at ${c.name} last night. ${cap(roughly(lost))} gone.`);
    }
    if (c.people < 6 && c.temper !== "machines") {
      gone(w, c.id, "dead");
      continue;
    }
    aging(w, c);
    quarrels(w, c);
    // --- and they have ideas
    if (c.idea && c.idea.at <= day) {
      const what = c.idea.what;
      c.idea = null;
      if (what === "raid") w.flags[`raid:${c.id}`] = w.t;
    }
    const like = likeOf(w, c.id), theirs = c.people * (1 + (GOOD[c.temper] ?? 2) * 0.1), mine = heads(w) + hands(w).length * 2, bold = clamp(theirs / Math.max(6, mine), 0.4, 2.2);
    const hungry = c.last.hungry != null && c.last.hungry > 0 ? 0.03 : 0;
    if (!c.idea && !c.pacts.some((p) => p.kind !== "trade") && c.temper !== "machines" && (c.met || c.temper === "gang") && day > 11 && r.chance(((c.war != null ? 0.09 : like < -28 ? s.raids * 2.6 : like < 6 ? s.raids : 0) * bold + (like < 15 ? hungry : 0)) * (w.t - (w.flags.tracks ?? -999) < 60 ? 1.8 : 1)) && w.t - (c.last.raid ?? -999) > 24 * 9) {
      c.idea = { what: "raid", at: day, on: "home", hour: 1 + r.next() * 2.5 };
      w.flags[`raid:${c.id}`] = w.t;
      warned(w, c.id);
    }
  }
  visits(w);
  exchanges(w);
}
/** A friend, or somebody with a radio, hears about it first. */
function warned(w: World, id: string) {
  const r = dice(w), friend = Object.values(w.camps).find((o) => o.id !== id && !o.gone && o.met === 2 && o.temper !== "machines" && likeOf(w, o.id) > 24);
  if (friend && r.chance(0.55)) put(w, "warned", { camp: friend.id, who: { b: friend.leader, them: id } });
  else if (r.chance(0.34) && !w.calls.length && athome(w).length) put(w, "asks_side", { camp: id });
}
/** Raids happen in the small hours. */
export function nightRaids(w: World) {
  const h = w.t % 24;
  for (const c of Object.values(w.camps)) {
    const at = w.flags[`raid:${c.id}`];
    if (!at || c.gone || h < 1 || h > 4.5) continue;
    delete w.flags[`raid:${c.id}`];
    c.idea = null;
    // half as many again, if somebody else has lent them some
    const band = w.flags[`band:${c.id}`] != null && w.t - w.flags[`band:${c.id}`] < 45 * 24;
    raided(w, c.id, Math.max(3, Math.round(c.people * (0.16 + dice(w).next() * 0.16) * (band ? 1.5 : 1))));
  }
}
/** Leaders get old, and get pushed. */
function aging(w: World, c: Camp) {
  const r = dice(w), lead = w.people[c.leader];
  c.seconds = c.seconds.filter((id) => w.people[id] && !w.people[id].dead);
  if (c.temper === "machines") return;
  const age = lead ? ageOf(w, lead) : 99, second = c.seconds.map((id) => w.people[id]).sort((a, b) => a.nature.loyal - b.nature.loyal)[0];
  const pushed = second && second.nature.loyal < 0 && r.chance(0.0011 * (1 - second.nature.loyal) * (c.stores.food < c.people ? 3 : 1)), old = r.chance(age > 60 ? ((age - 58) / 10) ** 2 * 0.0002 : 0.00005);
  if (lead && !lead.dead && !pushed && !old) return;
  if (lead) lead.dead = { at: w.t, how: pushed ? "pushed" : "age" };
  const next = pushed ? second : (c.seconds.map((id) => w.people[id]).sort((a, b) => stat(w, b, "charm") - stat(w, a, "charm"))[0] ?? makePerson(w, { camp: c.id, good: 1 }));
  c.seconds = c.seconds.filter((id) => id !== next.id);
  if (!c.seconds.length) c.seconds.push(makePerson(w, { camp: c.id }).id);
  c.leader = next.id;
  c.uncovered = [];
  for (const x of c.reasons) x.worth *= 0.5;
  if (c.pacts.length && next.nature.honest < 0 && r.chance(0.5)) c.pacts.pop();
  if (c.met) put(w, pushed ? "pushed_out" : "new_leader", { camp: c.id, who: { b: next.id, was: lead?.name ?? "the old one" } });
}
function quarrels(w: World, c: Camp) {
  const r = dice(w);
  for (const [id, v] of Object.entries(c.towards)) {
    const o = w.camps[id];
    if (!o || o.gone) continue;
    c.towards[id] = clamp(v + (GROUNDS[c.id].towards[id] - v) * 0.012 + (r.next() - 0.5) * 3.4, -100, 100);
    if (c.feud[id] == null && c.towards[id] < -62 && r.chance(0.02)) {
      c.feud[id] = w.t;
      o.feud[c.id] = w.t;
      o.towards[c.id] = Math.min(o.towards[c.id] ?? 0, -50);
      if (c.met === 2 && o.met === 2) put(w, "sides", { camp: c.id, who: { b: c.leader, them: id } });
      else if (c.met && o.met) tell(w, "camp", `There's shooting between ${c.name} and ${o.name}.`);
    } else if (c.feud[id] != null) {
      if (r.chance(0.05)) {
        c.people = Math.max(3, c.people - r.int(0, 2));
        o.people = Math.max(3, o.people - r.int(0, 2));
        o.wall = clamp(o.wall - 6, 5, 100);
      }
      if (r.chance(0.018)) {
        delete c.feud[id];
        delete o.feud[c.id];
        c.towards[id] = -30;
        o.towards[c.id] = -30;
        if (c.met && o.met) tell(w, "camp", `It's gone quiet between ${c.name} and ${o.name}. Nobody won.`);
      }
    }
  }
}
/** Regular carts, and people who've come to find out who you are. */
function visits(w: World) {
  const r = dice(w), day = dayOf(w.t);
  for (const c of Object.values(w.camps)) {
    if (c.gone) continue;
    // one of the ones you've not met finds you first
    const due: Record<string, number> = { pool: 5, glass: 9, close: 14, chapel: 17, baths: 21, station: 25 };
    if (c.met < 2 && day >= due[c.id] && r.chance(0.16) && w.t - (w.last.came ?? -99) > 60 && !w.calls.length) {
      w.last.came = w.t;
      const by = c.seconds[0] ?? c.leader;
      if (put(w, `comes_${c.id}`, { camp: c.id, who: { b: by } })) meetCamp(w, c.id);
      return;
    }
    if (c.met === 2 && c.pacts.some((p) => p.kind === "trade" || p.kind === "together") && w.t - (c.last.cart ?? c.pacts[0].since) > 24 * 7 && w.t - (w.last.cart ?? -999) > 24 * 4.5 && !w.calls.length && !w.table) {
      c.last.cart = w.last.cart = w.t;
      put(w, "cart", { camp: c.id, who: { b: r.pick(c.seconds) ?? c.leader } });
      return;
    }
    if (c.pacts.some((p) => p.kind === "together") && r.chance(0.16)) {
      const g = r.pick((Object.keys(GROUNDS[c.id].has) as Good[]).filter((k) => k !== "plm")) ?? "food", n = Math.max(1, Math.round((spare(w, c.id, g) * 0.06 + 2) * (g === "medicine" ? 0.4 : 1)));
      w.home.stores[g] += n;
      c.stores[g] = Math.max(0, c.stores[g] - n);
      tell(w, "camp", `${cap(c.name)} sent ${n} ${g}. Their share.`);
    }
  }
}
/** People living with somebody else for a while. */
function exchanges(w: World) {
  const r = dice(w);
  for (const p of ours(w)) if (p.away && p.away.why !== "held") {
    const c = w.camps[p.away.camp], days = (w.t - p.away.since) / 24;
    if (!c || c.gone) continue;
    because(w, c.id, `${p.name} lives with them`, 1.1, 0.35);
    p.tired = clamp(p.tired - 20);
    p.strain = clamp(p.strain - 0.5);
    p.hurt = clamp(p.hurt - 3);
    if (r.chance(0.09)) uncover(w, c.id, p.id);
    const o = w.people[r.pick([c.leader, ...c.seconds])];
    if (o && o.looks.shape !== "machine") {
      const b = bond(w, p, o);
      b.like = clamp(b.like + 2.2, -100, 100);
      if (b.spark > 0.45 && b.like > 40 && b.tie !== "together" && r.chance(0.06)) put(w, "stays", { camp: c.id, who: { a: p.id, b: o.id } });
    }
    if (c.war != null) {
      p.away = null;
      if (r.chance(0.35)) die(w, p, "people");
      else tell(w, "camp", `They let ${p.name} go. They kept the boots.`, p.id);
    } else if (days > 20 && r.chance(0.12)) {
      p.away = null;
      tell(w, "camp", `${p.name}'s home from ${c.name}. ${r.pick(["Fatter.", "Quieter.", "Talking like them, a bit.", "Glad to be back, they say. They say it twice."])}`, p.id);
    }
  }
}
/** Find something out about them that they'd rather you didn't know. */
export function uncover(w: World, id: string, who: string | null): boolean {
  const c = w.camps[id], g = GROUNDS[id], all: [string, string][] = [];
  for (const s of [g.leader, ...g.seconds]) {
    const p = Object.values(w.people).find((x) => x.camp === id && x.name === s.name && !x.dead);
    if (!p) continue;
    all.push([`wants_${s.name.toLowerCase()}`, `Somebody told us what ${s.name} wants, over at ${c.name}. ${s.ambition}`], [`secret_${s.name.toLowerCase()}`, `Something about ${s.name}, at ${c.name}, that's not meant to get about. ${s.secret}`]);
  }
  const l = all.filter(([k]) => !c.uncovered.includes(k)), at = l.filter(([k]) => k.startsWith("wants")).concat(dice(w).chance(0.45) ? l.filter(([k]) => k.startsWith("secret")) : []);
  if (!at.length) return false;
  const [k, says] = dice(w).pick(at);
  c.uncovered.push(k);
  tell(w, "camp", says, who);
  return true;
}
/** Everything you've found out about them, as you'd say it. */
export function whatWeKnow(w: World, id: string): string[] {
  const g = GROUNDS[id];
  return w.camps[id].uncovered.map((k) => {
    const [kind, n] = k.split("_"), s = [g.leader, ...g.seconds].find((x) => x.name.toLowerCase() === n)!;
    return kind === "wants" ? `${s.name} wants ${s.ambition.charAt(0).toLowerCase()}${s.ambition.slice(1)}` : s.secret.replace(/^(He|She|It)\b/, s.name);
  });
}

const camp = (w: World, c: { camp: string | null }) => w.camps[c.camp ?? ""];
teach({
  meet: (w, c, [id]) => meetCamp(w, id ?? c.camp!),
  smoke: (w, c, [id]) => smoke(w, id ?? c.camp!, ourOwn(w, c)),
  promise: (w, c, [kind]) => promise(w, c.camp!, kind as "peace"),
  breaks: (w, c) => {
    camp(w, c).pacts = [];
    w.name.word = clamp(w.name.word - 12, -50, 100);
    because(w, c.camp!, "You broke your word", -30, 0.15);
  },
  war: (w, c, [id]) => war(w, id ?? c.camp!),
  /** Give them something out of the stores: "pay food 10". If there isn't enough, they get what there is. */
  pay: (w, c, [g, n]) => {
    const much = Math.min(w.home.stores[g as Good], Number(n)), k = camp(w, c);
    w.home.stores[g as Good] -= much;
    if (k) k.stores[g as Good] += much;
  },
  /** ...and get something out of theirs. */
  get: (w, c, [g, n]) => {
    const k = camp(w, c), much = k ? Math.min(Math.max(spare(w, k.id, g as Good), 2), Number(n)) : Number(n);
    if (k) k.stores[g as Good] = Math.max(0, k.stores[g as Good] - much);
    w.home.stores[g as Good] += Math.round(much);
  },
  /** "trade"; or "trade medicine", with some of theirs on the table already; or "trade food for water 10", with both */
  trade: (w, c, [want, , ours, n]) => {
    const k = camp(w, c), g = w.parties.find((x) => x.id === c.who.party), room = g ? canCarry(w, partyPeople(w, g)) : 60, some = want as Good, mine = ours as Good;
    const t: Table = { camp: k.id, party: g?.id ?? null, room, give: {}, take: {}, keys: [], ...(!g && c.from && w.people[c.from]?.camp === k.id ? { who: c.from } : {}) };
    const most = some ? Math.min(Math.floor(spare(w, k.id, some)), Math.floor(room / N.heavy[some])) : 0, has = mine ? Math.min(Number(n), Math.floor((g ? g.with?.[mine] : w.home.stores[mine]) ?? 0)) : 0;
    if (has > 0) {
      // nobody's first offer is their best one: three quarters of what they'd really go to
      t.give[mine] = has;
      let go = 0;
      while (go < most && weighTable(w, { ...t, take: { [some]: go + 1 } }).ratio >= 1) go++;
      if (go > 0) t.take[some] = Math.ceil(go * 0.75);
    } else if (most > 0) t.take[some] = Math.min(most, some === "medicine" ? 5 : 10);
    w.table = t;
  },
  owes: (w, c, [n]) => {
    camp(w, c).owes += Number(n);
  },
  uncover: (w, c, [id]) => {
    if (!uncover(w, id ?? c.camp!, ourOwn(w, c))) w.passing = { who: ourOwn(w, c), camp: null, says: "Nothing we didn't know.", at: w.t };
  },
  gossip: (w, c) => gossip(w, c.camp!, ourOwn(w, c)),
  stay: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who], g = w.parties.find((x) => x.id === c.who.party);
    if (!p) return;
    if (g) g.people = g.people.filter((id) => id !== p.id);
    p.out = null;
    p.away = { camp: c.camp!, why: "guest", since: w.t };
    because(w, c.camp!, `${p.name} lives with them`, 6, 0.35);
    if (g && !g.people.length) {
      w.parties.splice(w.parties.indexOf(g), 1);
      addStores(w.home.stores, g.got);
    }
  },
  creepin: (w, c) => {
    const g = w.parties.find((x) => x.id === c.who.party);
    if (g) rob(w, g);
  },
  stormin: (w, c) => {
    const g = w.parties.find((x) => x.id === c.who.party);
    if (g) storm(w, g);
  },
  /** They've lost. What becomes of them is up to you. */
  settle: (w, c, [how]) => {
    const k = camp(w, c), g = w.parties.find((x) => x.id === c.who.party), people = g ? partyPeople(w, g) : [];
    if (how === "empty") {
      if (g) addStores(g.got, fillFrom(k.stores, canCarry(w, people) * 2.4));
      because(w, k.id, "You took everything", -50, 0.1);
      war(w, k.id);
    } else if (how === "kneel") {
      k.war = null;
      k.pacts = [{ kind: "peace", since: w.t }, { kind: "trade", since: w.t }];
      k.last.kneels = w.t;
      because(w, k.id, "They do as they're told", 18, 0.35);
      because(w, k.id, "They haven't forgotten the night you came", -26, 0.05);
      if (g) addStores(g.got, fillFrom(k.stores, canCarry(w, people)));
    } else if (how === "in") {
      const n = Math.max(1, Math.round(k.people * 0.6));
      w.home.settlers += n;
      w.home.tally.came += n;
      w.flags[`among:${k.id}`] = n;
      mood(w, `${cap(k.name)}'s people at our table`, -7);
      if (g) addStores(g.got, fillFrom(k.stores, canCarry(w, people) * 1.6));
      gone(w, k.id, "us");
    } else if (how === "burn") {
      if (g) addStores(g.got, fillFrom(k.stores, canCarry(w, people)));
      for (const p of people) against(p, { kind: -2.5 }, 6);
      w.name.kind = clamp(w.name.kind - 14, -50, 100);
      gone(w, k.id, "us");
    }
    if (g) turnBack(w, g);
  },
  end: (w, c, [how]) => gone(w, c.camp!, how ?? "left"),
  scale: (w, c, [n]) => {
    const k = camp(w, c);
    k.people = Math.max(3, Math.round(k.people + Number(n)));
  },
  towards: (w, c, [who, n]) => {
    const k = camp(w, c), o = c.who[who] ?? who;
    if (k && w.camps[o]) {
      k.towards[o] = clamp((k.towards[o] ?? 0) + Number(n), -100, 100);
      w.camps[o].towards[k.id] = clamp((w.camps[o].towards[k.id] ?? 0) + Number(n), -100, 100);
    }
  },
  likes: (w, c, [who, n, why]) => because(w, c.who[who] ?? who, why ?? "Something you did", Number(n)),
  putup: (w, c, [who]) => {
    // whoever you've backed takes the chair
    const k = camp(w, c), p = w.people[c.who[who] ?? who], was = w.people[k.leader];
    if (!p || p.dead) return;
    k.seconds = k.seconds.filter((x) => x !== p.id);
    if (was && !was.dead) was.dead = { at: w.t, how: "pushed" };
    k.leader = p.id;
    k.reasons = [];
    because(w, k.id, `${p.name} owes you the chair`, 42, 0.12);
  },
  coalition: (w) => {
    if (!w.coalition) w.coalition = { since: w.t, name: "the Table", rules: [], seat: "home" };
    for (const c of Object.values(w.camps)) if (!c.gone && c.pacts.some((p) => p.kind === "together")) c.last.table = w.t;
  },
  rule: (w, _, [what]) => {
    if (w.coalition && !w.coalition.rules.includes(what)) w.coalition.rules.push(what);
  },
  seat: (w, c, [who]) => {
    if (w.coalition) w.coalition.seat = who === "them" ? c.camp! : who;
  },
  endfeud: (w, c, [who]) => madeUp(w, c.camp!, c.who[who] ?? who),
  /** One of ours goes to live there for good. */
  moveto: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p) return;
    p.away = null;
    p.camp = c.camp!;
    w.home.tally.left++;
  },
  back: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) p.away = null;
  },
  /** One of theirs comes to live with us. */
  putjoin: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who], k = w.camps[p?.camp ?? ""];
    if (!p) return;
    if (k) {
      k.seconds = k.seconds.filter((x) => x !== p.id);
      k.people = Math.max(3, k.people - 1);
      if (!k.seconds.length) k.seconds.push(makePerson(w, { camp: k.id }).id);
    }
    Object.assign(p, { camp: "home", away: null, loyal: 72 });
    w.home.tally.came++;
  },
  putnew: (w, c, [name]) => {
    const k = camp(w, c), p = Object.values(w.people).find((x) => x.name === name && x.camp === c.camp && !x.dead), was = w.people[k.leader];
    if (!p || p.id === k.leader) return;
    if (dice(w).chance(0.62)) {
      if (was) was.dead = { at: w.t, how: "pushed" };
      k.leader = p.id;
      k.seconds = k.seconds.filter((x) => x !== p.id);
      if (!k.seconds.length) k.seconds.push(makePerson(w, { camp: k.id }).id);
      k.held = Math.max(0, k.held - 45);
      because(w, k.id, `You stood behind ${name}`, 26, 0.14);
      tell(w, "camp", `It's ${name} at ${k.name} now. ${was?.name ?? "The other one"} is in a room with the door shut, talking to somebody who isn't there.`, p.id);
    } else {
      p.dead = { at: w.t, how: "pushed" };
      k.seconds = k.seconds.filter((x) => x !== p.id);
      if (!k.seconds.length) k.seconds.push(makePerson(w, { camp: k.id }).id);
      because(w, k.id, "You went behind his back", -26, 0.14);
      tell(w, "camp", `${name} tried it. They've put ${name}'s boots outside the gate.`);
    }
  },
  sellkey: (w, c) => {
    const k = w.home.keys.pop();
    if (k && c.camp) camp(w, c).keys = [...keysOf(camp(w, c)), k];
  },
  addkey: (w, _, [opens]) => {
    w.home.keys.push({ id: `key${w.next++}`, opens: opens as "power", from: "bank" });
    w.below.slowed += 4;
  },
  burnglass: (w) => gone(w, "glass", "burned"),
  knock: (w, c) => {
    const g = w.parties.find((x) => x.id === c.who.party);
    if (!g) return;
    g.why = "talk";
    atCamp.go(w, g);
  },
  /** Something you know about them, said quietly. */
  leverage: (w, c) => {
    const k = camp(w, c), r = dice(w), g = GROUNDS[k.id], has = (Object.keys(g.has) as Good[]).filter((x) => x !== "plm");
    if (r.chance(0.68)) {
      const x = r.pick(has), n = Math.min(spare(w, k.id, x), x === "medicine" ? 5 : 16), to = w.parties.find((p) => p.id === c.who.party);
      k.stores[x] -= n;
      (to ? to.got : w.home.stores)[x] += n;
      k.owes += 1;
      because(w, k.id, "You know too much", -9, 0.12);
      w.passing = { who: c.from, camp: null, says: `It went very quiet. Then somebody went and got ${n} ${x}.`, at: w.t };
    } else {
      because(w, k.id, "You threatened us", -30, 0.14);
      w.name.word = clamp(w.name.word - 5, -50, 100);
      w.passing = { who: c.from, camp: null, says: "That was the wrong thing to say. I'd like to go home now.", at: w.t };
    }
  },
  /** Whoever likes you best, asked for something you can't pay for yet. */
  borrow: (w, c, [good, n]) => {
    const k = Object.values(w.camps).filter((x) => x.met === 2 && !x.gone && x.war == null).sort((a, b) => likeOf(w, b.id) - likeOf(w, a.id))[0], g = good as Good;
    if (!k) return;
    const much = Math.min(Number(n), Math.max(4, spare(w, k.id, g)));
    k.stores[g] = Math.max(0, k.stores[g] - much);
    w.home.stores[g] += much;
    k.owes -= 2;
    because(w, k.id, "You had to ask", 2, 0.1);
    w.passing = { who: ourOwn(w, c), camp: k.id, says: `${cap(k.name)} sent ${much} ${g}. They wrote it down.`, at: w.t };
  },
  /** What they owe, called in. */
  favour: (w, c) => {
    const k = camp(w, c), g = GROUNDS[k.id], x = dice(w).pick((Object.keys(g.has) as Good[]).filter((q) => q !== "plm")), n = Math.min(spare(w, k.id, x), x === "medicine" ? 6 : 18), to = w.parties.find((p) => p.id === c.who.party);
    if (k.owes < 1) return;
    k.owes--;
    k.stores[x] -= n;
    (to ? to.got : w.home.stores)[x] += n;
    w.passing = { who: ourOwn(w, c), camp: null, says: `${n} ${x}. That's us straight, they say.`, at: w.t };
  },
  /** People of theirs on your wall next time it's bad. */
  lend: (w, c, [n]) => {
    if (w.siege) w.siege.helps += Number(n);
    else w.flags.helps = (w.flags.helps ?? 0) + Number(n);
  },
});
/** Something they've heard: a place, a quarrel, somebody's secret, or something odd. */
export function gossip(w: World, id: string, who: string | null) {
  const r = dice(w), c = w.camps[id], others = Object.values(w.camps).filter((o) => o.id !== id && !o.gone), unmet = others.filter((o) => !o.met);
  const what = r.weighted(["smoke", "secret", "feud", "place"], [unmet.length ? 3 : 0, others.some((o) => o.met) ? 2 : 0, 1.6, 2]);
  if (what === "smoke") return smoke(w, r.pick(unmet).id, who);
  if (what === "secret" && uncover(w, r.pick(others.filter((o) => o.met)).id, who)) return;
  const feud = others.find((o) => (c.towards[o.id] ?? 0) < -35 && o.met);
  if (what === "feud" && feud) return void tell(w, "camp", `${cap(c.name)} can't stand ${feud.name}. It took them an hour to say why.`, who);
  const p = Object.keys(w.places).filter((k) => !w.places[k].known);
  if (p.length) {
    const k = r.pick(p);
    w.places[k].known = 1;
    return void tell(w, "found", `${cap(c.name)} told us about ${whereIs(k)}. They won't go near ${isAre(PLACE[k].called) === "are" ? "them" : "it"} themselves.`, who);
  }
  tell(w, "camp", `${cap(c.name)} talked about the weather. Everyone's very interested in the weather.`, who);
}
