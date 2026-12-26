// What's said while they're going through a building: one line on how things stand, what each of them is doing, what
// whoever's nearest whispers when something happens, and what could be done about whatever you've touched.
import data from "../content/world/inside.json";
import { newIndoors } from "../game/indoors";
import type { Game } from "../game/types";
import type { Offer } from "../inside/offers";
import { gridOf, straight } from "../inside/floor";
import { about, busy, hasOn, here, holding, laden, personOf, roomIn, shelfAt, standing, threat, up } from "../inside/rules";
import type { Beat, Doing, Inside, Mate, PileOf, Role } from "../inside/types";
import { hashSeed } from "../lineage/rng";
import { hourOf } from "../world/calendar";
import { GOODS, type Good, type World } from "../world/types";
import { amounts, CALLED, cap, capitals, inWords } from "../world/words";
import type { Choice, Face, Words } from "./blocks";
import type { View } from "./view";

const SAYS: Record<string, string[]> = data.says;
export interface Whisper {
  who: string | null;
  words: string;
  bad?: boolean;
}

// ------------------------------------------------------------------------------------------ where things are
const BY: Record<string, string> = {
  shelf: "by the shelves", rack: "by the racks", till: "by the till", counter: "by the counter", bed: "by the beds", pew: "in among the pews", altar: "by the altar", desk: "by the desk", table: "by the tables", safe: "by the safe", crate: "by the crates", cabinet: "by the cabinet", locker: "by the lockers",
  fridge: "by the fridges", machine: "by the machines", tank: "by the tank", vehicle: "by the van", stack: "by the bottles", timber: "by the timber", bales: "by the bales", sink: "by the sink", rows: "in the rows", font: "by the font", bell: "by the bell", stairs: "at the stairs", bench: "by the bench",
  case: "by the cases", battery: "by the batteries", mains: "by the pipes", pot: "by the plant pot",
};
/** And when there's only the one of them. */
const JUST_ONE: Record<string, string> = { shelf: "by the shelf", rack: "by the rack", bed: "by the bed", table: "by the table", crate: "by the crate", locker: "by the locker", fridge: "by the fridge", machine: "by the machine", case: "by the case", battery: "by the battery" };
const AT = /desk|stairs/;
export const roomSays = (name: string) => (/^(behind|round)/.test(name) ? name : `${AT.test(name) ? "at" : "in"} ${name}`);
/** "by the till", "in the back room", "right there": the way you'd say it with your mouth nearly shut. */
export function whereAt(i: Inside, t: number, from: number | null): string {
  if (from !== null && i.room[from] !== i.room[t]) return roomSays(i.rooms[i.room[t]].name);
  const x = t % i.w, y = (t / i.w) | 0, near = i.things.filter((q) => BY[q.what] && x >= q.x - 1 && x <= q.x + q.w && y >= q.y - 1 && y <= q.y + q.h).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (near) return (JUST_ONE[near.what] && i.things.filter((q) => q.what === near.what && i.room[q.y * i.w + q.x] === i.room[near.y * i.w + near.x]).length < 2 && JUST_ONE[near.what]) || BY[near.what];
  if (i.doors.some((d) => (d.a === t || d.b === t) && d.kind !== "gap")) return "by the door";
  const far = from === null ? 9 : straight(i.w, from, t);
  return far < 2.6 ? "right there" : far > 6 ? "at the far end" : "over there";
}
const NAMED: Record<PileOf, string> = { ...(Object.fromEntries(GOODS.map((g) => [g, CALLED[g]])) as Record<Good, string>), key: "a key card", implant: "an implant", paper: "something written down", rounds: "rounds", papers: "papers" };

/** Fill a line in: capitals after a full stop, and names where they go. */
const filled = (line: string, w: Partial<Record<"who" | "where" | "n" | "what", string>>) => capitals(line.replace(/\{(\w+)\}/g, (_, k: "who") => w[k] ?? ""));
/** One of the ways of saying it, and never the one that was used last. */
function oneOf(w: World, i: Inside, kind: string, of = 0, pointed?: Set<string>): string {
  const l = SAYS[kind];
  let k = hashSeed(w.seed, `${i.place}:${i.turn}:${kind}:${of}`) % l.length;
  if (pointed?.has(`last:${kind}:${k}`)) k = (k + 1) % l.length;
  if (pointed) {
    l.forEach((_, j) => pointed.delete(`last:${kind}:${j}`));
    pointed.add(`last:${kind}:${k}`);
  }
  return l[k];
}
/** Whoever's nearest to it says so, unless it's them it happened to. */
function teller(i: Inside, at: number | undefined, not?: string): Mate | null {
  const l = about(i).filter((m) => m.who !== not);
  if (at === undefined) return l[0] ?? null;
  return l.slice().sort((a, b) => straight(i.w, a.at, at) - straight(i.w, b.at, at))[0] ?? null;
}

/** Things nobody else would say for them. */
const OWN_WORDS = new Set(["full", "got", "got_last", "opened", "locked", "stuck", "cramped", "no_shot"]);
/** Whatever mattered most this turn, whispered. `pointed`: what's been pointed out already, so nobody says it twice. */
export function whisper(w: World, beats: readonly Beat[], pointed: Set<string>): Whisper | null {
  const i = w.inside!, of = (is: Beat["is"]) => beats.filter((b) => b.is === is), say = (kind: string, b: Beat | null, more: Parameters<typeof filled>[1] = {}, bad = false): Whisper => {
    const own = OWN_WORDS.has(kind), m = teller(i, b?.at, own ? undefined : b?.who), self = own ? b?.who : undefined;
    return { who: self ?? m?.who ?? null, words: filled(oneOf(w, i, kind, b?.id ?? 0, pointed), { ...(b?.who ? { who: w.people[b.who]?.name } : {}), ...(b?.at !== undefined && more.where === undefined ? { where: whereAt(i, b.at, m?.at ?? null) } : {}), ...more }), ...(bad ? { bad } : {}) };
  };
  const [lost] = of("lost"), [bitten] = of("bitten"), [hurt] = of("hurt"), [spotted] = of("spotted"), after = of("after"), [broke] = of("broke"), [arrive] = of("arrive"), woke = of("woke"), [wary] = of("wary"), [freed] = of("freed"), [ajar] = of("ajar").filter((b) => i.others.find((o) => o.id === b.id)?.seen);
  const [bolts] = of("bolts"), [leads] = of("leads"), [curious] = of("curious"), [bound] = of("bound");
  if (lost) return say("lost", lost, {}, true);
  if (bitten) return say("bitten", bitten, {}, true);
  if (hurt) return say("hurt", hurt, {}, true);
  const warm = of("warm").map((b) => i.others.find((q) => q.id === b.id)!).filter((o) => o && !o.down);
  if (bolts) return say("bolts", bolts, {}, true);
  if (leads) return say("leads", leads, { n: inWords(leads.n ?? 1) });
  if (spotted) return say("spotted", { ...spotted, who: undefined }, {}, true);
  if (wary) return say("wary", { ...wary, who: undefined }, {}, true);
  if (ajar) return say("ajar", { ...ajar, who: undefined }, {}, true);
  if (after.length) return say(after.length > 1 ? "after_some" : "after", { ...after[0], who: undefined }, {}, true);
  if (broke) return say("broke", broke, {}, true);
  if (freed) return say("freed", freed);
  if (arrive) return say("arrive", arrive, {}, true);
  const heard = woke.filter((b) => i.others.find((o) => o.id === b.id)?.seen);
  if (heard.length) return say(heard.length > 1 ? "woke_some" : "woke", heard[0], { n: inWords(heard.length) }, true);
  // a door's worth a word when they start on it, when it's giving, and when it's going: not every time it's hit
  for (const b of of("bang")) {
    const d = i.doors.find((q) => q.a === b.at && q.b === b.to), how = !d ? "bang" : d.hold <= 2 ? "bang_going" : d.hold <= 4 ? "bang_giving" : "bang", key = `${how}:${b.at}`;
    if (pointed.has(key)) continue;
    pointed.add(key);
    return say(how, b, {}, true);
  }
  const [heardOne] = of("heard");
  if (heardOne) return { ...say("heard", { ...heardOne, at: undefined }, {}, true), who: heardOne.who ?? null };
  // the ones that have only just come into sight
  const seen = of("seen").map((b) => ({ b, o: i.others.find((q) => q.id === b.id)! })).filter((q) => q.o && !q.o.down && q.o.kind !== "folk");
  if (seen.length) {
    const odd = seen.find((q) => q.o.kind === "guard") ?? seen.find((q) => q.o.is >= 2) ?? seen.find((q) => q.o.kind);
    if (odd) return say(odd.o.kind === "guard" ? "seen_guard" : odd.o.is >= 2 ? "seen_awake" : `seen_${odd.o.kind}`, odd.b);
    const said = say(seen.length > 1 ? "seen_some" : "seen_one", seen[0].b, { n: inWords(seen.length) });
    return said && seen.length === 2 ? { ...said, words: said.words.replace("all of them", "both of them").replace("All facing", "Both facing") } : said;
  }
  if (warm.length) return { ...say(warm.length === 1 && warm[0].fails ? "warm_cold" : "warm", { ...of("warm")[0], at: undefined }, { n: inWords(warm.length) }), who: of("warm")[0].who ?? null };
  if (curious) return say("curious", curious);
  if (bound) return say("bound", bound);
  const [locked] = of("locked"), [stuck] = of("stuck"), [full] = of("full"), [opened] = of("opened").filter((b) => b.of === "pick" || b.of === "drill"), [missed] = of("missed"), [down] = of("down"), [got] = of("got"), [stirs] = of("stirs").filter((b) => i.others.find((o) => o.id === b.id)?.seen), [thrown] = of("thrown"), out = of("out");
  if (locked) return say("locked", locked);
  if (missed) return say("missed", { ...missed, who: undefined }, {}, true);
  if (stirs) return say("stirs", stirs);
  if (opened) return say("opened", opened);
  if (down) return say("down", { ...down, who: undefined });
  if (thrown) return say("thrown", { ...thrown, at: thrown.to });
  if (stuck) return say(stuck.of === "sight" ? "no_shot" : stuck.of ? "cramped" : "stuck", stuck);
  if (full) return say("full", full);
  const news = goodsInSight(i).filter((k) => !pointed.has(`p${k}`));
  if (news.length) {
    for (const k of news) pointed.add(`p${k}`);
    const best = news.map((k) => i.piles[k]).sort((a, b) => Number(b.of === i.want) - Number(a.of === i.want) || Number(!!b.key) - Number(!!a.key) || Number(!!b.implant) - Number(!!a.implant) || b.much - a.much)[0];
    return say("goods", { is: "goods", at: best.at }, { what: NAMED[best.of] });
  }
  if (got && !i.calm) return say(got.at != null && shelfAt(i, got.at) >= 0 && !hasOn(i, got.at) ? "got_last" : "got", got); // nobody says so about their own kitchen
  if (out.length && here(i).length) return say("out", out[0]);
  return null;
}
export const goodsInSight = (i: Inside): number[] => i.piles.flatMap((p, k) => (p.much > 0 && i.seen[p.at] ? [k] : []));
/** What's said before anybody's gone in. */
export const atDoor = (w: World): Whisper => ({ who: about(w.inside!)[0]?.who ?? null, words: oneOf(w, w.inside!, w.inside!.round && (w.inside!.camp || (w.flags.hands ?? 0) < 3) ? "door_round" : "door") });
/** And when there's nothing else to say, once they've got where they were going: the first time they stand in each room, and then nobody bothers. */
export function settled(w: World, pointed: Set<string>): Whisper | null {
  const i = w.inside!, [m] = about(i), key = m && `room:${i.room[m.at]}`;
  if (!m || i.calm || pointed.has(key)) return null;
  pointed.add(key);
  return { who: m.who, words: oneOf(w, i, standing(i).some((o) => o.seen) ? "there" : "nothing", 0, pointed) };
}

// ------------------------------------------------------------------------------------------ how it stands
/** Said under a face: there's only room there for about eleven letters. */
export const WORKING: Record<Doing, string> = { fill: "filling up", grab: "grabbing", open: "opening it", shut: "shutting it", pick: "picking it", kick: "kicking it", drill: "drilling", strike: "hitting it", shoot: "aiming", throw: "throwing", round: "out back", ring: "at the bell", drop: "unloading", brace: "holding it", use: "busy", watch: "watching", bind: "mending", shout: "shouting" };
/** What somebody else's person says for themselves. */
export const ASKED: Record<Role, string> = { with: "with us", door: "lookout", noise: "out front" };
export function doing(w: World, i: Inside, m: Mate): { says: string; bad: boolean } {
  const p = personOf(w, m), poorly = p.hurt > 42;
  if (m.out) return { says: "outside", bad: false };
  if (m.away) return { says: m.friend ? "gone off" : "out back", bad: false };
  if (m.off) return { says: "leaving", bad: true };
  if (threat(i, gridOf(i), m)) return { says: "fighting", bad: true };
  if (i.bitten.includes(m.who)) return { says: "bitten", bad: true };
  if (m.job && !m.way.length && !(m.friend && m.job.do === "watch")) return { says: WORKING[m.job.do], bad: false };
  if (m.way.length) return { says: { creep: "creeping", walk: "walking", run: "running" }[m.pace], bad: false };
  if (poorly) return { says: "hurt", bad: true };
  if (m.friend) return { says: ASKED[m.friend], bad: false };
  return { says: roomIn(w, m) < 1 ? "full" : laden(w, m) ? "loaded" : "ready", bad: false };
}
/** What they've got between them, so far. */
export function bagged(i: Inside): string {
  const all: Partial<Record<Good, number>> = {};
  let keys = 0, implants = 0, papers = 0;
  for (const m of i.mates) if (!i.lost.includes(m.who)) {
    for (const g of GOODS) if (m.bag.goods[g]) all[g] = (all[g] ?? 0) + m.bag.goods[g]!;
    keys += m.bag.keys.length;
    implants += m.bag.implants.length;
    papers += m.bag.papers.length;
  }
  const l = [amounts(all, 3), keys ? (keys > 1 ? `${inWords(keys)} key cards` : "a key card") : "", implants ? (implants > 1 ? `${inWords(implants)} implants` : "an implant") : "", papers ? "something to read" : ""].filter(Boolean);
  return l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`.replace(/( and .*) and /, "$1, and ") : (l[0] ?? "");
}
/** What anybody would say if you asked them whether to stand there. */
const stands = (h: number, some: boolean) => (h > 0.65 ? "You'd manage." : h > 0.3 ? "It'd be close." : some ? "That's too many." : "Somebody'd get hurt.");
export function insideLine(w: World): Words {
  const i = w.inside!, known = standing(i).filter((o) => o.seen && o.kind !== "guard"), guards = standing(i).filter((o) => o.seen && o.kind === "guard"), after = standing(i).filter((o) => o.is === 3).length, upNow = known.filter((o) => o.is === 2).length, stirring = known.filter((o) => o.is === 1).length, asleep = known.filter((o) => o.is === 0).length, have = bagged(i);
  const s = i.camp
    ? i.spotted.length ? "*They know you're here.*" : guards.some((o) => o.is >= 2) ? "*Somebody's heard something.*" : guards.length ? `${cap(inWords(guards.length))} of theirs that you've seen. ${guards.length > 1 ? "None of them has" : "They haven't"} seen you.` : "Nobody's seen you."
    : after ? `*${cap(inWords(after))} of them ${after > 1 ? "are" : "is"} after you.* ${stands(holding(w), after > 1)}`
    : i.coming > 0 ? "*There are more on the stairs.*"
    : upNow ? `*${cap(inWords(upNow))} ${upNow > 1 ? "are" : "is"} awake*${asleep + stirring ? `, and ${inWords(asleep + stirring)} asleep` : ""}. Nobody's been seen.`
    : stirring ? `${cap(inWords(asleep + stirring))} asleep. ${stirring > 1 ? `${cap(inWords(stirring))} of them are` : "One of them's"} restless.`
    : asleep ? `**${cap(inWords(asleep))} asleep**, that you've seen.`
    : i.killed ? "Nothing else moving." : i.turn ? "Nothing's heard you." : `At the door of ${i.called}. ${i.dark ? "Pitch black in there." : "Not much light in there."}`;
  // the first time anybody's taken in, and never again: `hands` is how much of it they've done
  const knows = w.flags.hands ?? 0;
  if (!w.opening && knows < 2 && !after && !upNow && (!knows || i.piles.some((p) => p.much > 0 && i.seen[p.at]))) return knows ? "**Touch a thing** to see what they could do." : "**Touch the floor** to send them there.";
  return have ? `${s} ${cap(have)} in the bags.` : s;
}

// ------------------------------------------------------------------------------------------ the whole view
const ICON: Record<string, string> = { creep: "creep", walk: "walk", run: "run", throw: "throw", round: "walk", open: "door", shut: "door", brace: "lean", pick: "keys", kick: "kick", drill: "tools", fill: "bag", grab: "sweep", take: "bag", strike: "blade", guard: "blade", shoot: "gun", ring: "bell", watch: "eye", bind: "heart", "role:with": "bag", "role:door": "door", "role:noise": "bell", "out:creep": "creep", "out:walk": "walk", "out:run": "run" };
export const offerTag = (o: Offer, k: number): Choice => ({ icon: ICON[o.id] ?? "step", word: o.says, says: o.note, act: `in:do:${k}`, ...(o.bad ? { bad: true } : k === 0 ? { best: true } : {}) });
export function insideView(g: Game, v: View): View {
  const { w } = g, i = w.inside!, ui = (g.ui.indoors ??= newIndoors(w)), faces: Face[] = i.mates.filter((m) => up(i, m) || m.out).map((m) => {
    const d = doing(w, i, m);
    return { who: m.who, name: personOf(w, m).name, says: d.says, bad: d.bad, act: m.out || m.away ? "" : `in:who:${m.who}`, on: ui.who === m.who };
  });
  const tags = ui.run ? [] : ui.offers.map(offerTag), going = busy(i);
  if (!ui.run && ui.out) tags.push({ icon: "wait", word: "Leave them to it", says: "they'll do it their own way", act: "in:leave" });
  return {
    ...v, mode: "inside", clock: hourOf(w.t + 0.2 + i.turn * data.numbers.hour), line: ui.note ?? insideLine(w), rest: ui.note ?? insideLine(w), faces, tiles: null, facts: [], due: [], sheet: null, shut: null, dim: false, days: null,
    note: ui.said ? { who: ui.said.who, where: ui.said.who ? (w.people[ui.said.who]?.name ?? "") : "", words: ui.said.words, ...(ui.said.bad ? { bad: true } : {}) } : null,
    tags, big: ui.run ? { what: "stop", word: "Hold on", act: "in:stop" } : { what: "step", word: going ? "Go on" : standing(i).some((o) => o.is === 3) ? "Stand" : "Wait", act: "in:on" },
    small: ui.run ? null : ui.out ? { icon: "back", word: "Not yet", act: "in:out" } : { icon: "door", word: "Get out", act: "in:out" }, running: ui.run,
  };
}
