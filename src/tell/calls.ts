// Somebody needs you: the note with their face on it and the answers hanging under it. And, when nobody does, what's
// most worth doing next, in the mouth of whoever would say it.
import said from "../content/world/said.json";
import { hashSeed } from "../lineage/rng";
import { nextOf } from "../world/dice";
import { dayOf, hourOf, isDark, light, lying, partOf, seasonOf, weatherOf } from "../world/calendar";
import { GROUNDS, KINDS, PLACE, PLACES } from "../world/content";
import { bedsOf, costOf, lasts, worst } from "../world/home";
import { toStart } from "../world/keys";
import { stillThere } from "../world/mornings";
import { outsideNow } from "../world/night";
import { abed, ageOf, athome, heads, isChild, stat } from "../world/people";
import { emptied, promises, whereIs } from "../world/places";
import { bondKey } from "../world/ties";
import type { Call, Good, Person, World } from "../world/types";
import { CALLED, cap, capitals, inWords, roughly } from "../world/words";
import { tie, type Choice, type Note, type Words } from "./blocks";
import { forDays } from "./home";
import { whereabouts, whereTo } from "./going";

/** Which call is being put to you. One at a time, the oldest first: nobody dies while you're looking elsewhere. */
export const asking = (w: World): Call | null => w.calls[0] ?? null;
export function noteOf(w: World, c: Call): Note {
  return { who: c.from && w.people[c.from] ? c.from : c.camp ? (w.camps[c.camp]?.leader ?? null) : null, where: c.where, words: c.says, party: c.who.party, ...(c.who.morning ? { screen: true } : {}), bad: c.tags.some((t) => t.bad) && !c.tags.some((t) => !t.bad) };
}
export const answersTo = (c: Call): Choice[] =>
  c.tags.map((t, i) => ({ icon: t.icon, word: t.word, says: t.says, act: `${t.do === "board" ? "inside" : "answer"}:${c.id}:${i}`, ...(t.bad ? { bad: true } : {}), ...(t.best ? { best: true } : {}) }));

export interface Idea {
  who: string | null;
  says: Words;
  /** how badly it's wanted, 0 to 10 */
  much: number;
  /** it means somebody going out: said while there's still time to be back before dark */
  out?: boolean;
}
const by = (l: Person[], f: (p: Person) => number) => (l.length ? l.reduce((a, b) => (f(b) > f(a) ? b : a)) : null);
/** The nearest place we know of that might still have some, with not too many asleep in it. */
export function nearest(w: World, g: Good | "keys"): string | null {
  const l = PLACES.filter((p) => {
    const at = w.places[p.id], gives = g === "keys" ? KINDS[p.kind].keys : promises(p.id).includes(g);
    return gives && at.known > 0 && !at.mine && !(at.known > 1 && (g === "keys" ? !at.keys.length : (at.left[g] ?? 0) < 1)) && !(at.known === 3 && emptied(at));
  });
  const cost = (id: string) => PLACE[id].far + (w.places[id].heard ?? KINDS[PLACE[id].kind].asleep[0] * 1.6) * 34 + w.places[id].loud * 7 - (w.places[id].told ? 500 : 0);
  return l.sort((a, b) => cost(a.id) - cost(b.id))[0]?.id ?? null;
}
/** What wants doing, most pressing first. */
export function ideas(w: World): Idea[] {
  const up = athome(w).filter((p) => !isChild(w, p) && p.id !== w.leader && !abed(p)), here = up.length ? up : athome(w).filter((p) => !isChild(w, p)), out: Idea[] = [], s = w.home.stores, day = dayOf(w.t), dark = isDark(w.t);
  const cook = by(here, (p) => p.nature.generous + p.nature.kind + (p.past === "cook" ? 5 : 0) + (p.id === "bea" ? 2 : 0)), eyes = by(here, (p) => stat(w, p, "senses") + (p.job === "watch" ? 3 : 0)), nurse = by(here, (p) => p.skills.medicine), hands = by(here, (p) => p.skills.building), nosy = by(here, (p) => stat(w, p, "wits") + (p.job === "study" ? 5 : 0));
  const going = (g: Good) => w.parties.some((p) => p.why === g || p.why === "anything");
  const fetch = (g: Good, who: Person | null, much: number, say: (at: string, it: string) => Words) => {
    if (much <= 0 || going(g) || (!early && much < 7.5)) return;
    const id = nearest(w, g);
    out.push({ who: who?.id ?? null, much, out: true, says: id ? say(tie(`${PLACE[id].called} ${PLACE[id].where}`, `go:place:${id}:${g}`), tie(cap(PLACE[id].called), `go:place:${id}:${g}`)) : `We want ${CALLED[g]}, and there's nowhere left we know of. ${tie("Somebody should have a look round", "go:look")}.` });
  };
  const food = lasts(w, "food"), water = lasts(w, "water"), early = hourOf(w.t) < 15 && !dark;
  // said a different way every morning and every afternoon, till every way's been used
  const way = (what: string, ...l: string[]) => nextOf(l, hashSeed(w.seed, what), day * 2 + (hourOf(w.t) < 10 ? 0 : 1));
  if (!dark) {
    fetch("water", cook, 9.5 - water * 2.4, (at, it) => way("water", `Water ${forDays(water)}. There's ${at}, and there'll be ${PLACE[nearest(w, "water")!].kind === "pub" ? "something in the cellar" : "some in there"}.`, `I've had the lid off the tank. Water ${forDays(water)}. ${it} might still have some.`, `Water ${forDays(water)}, and that's with nobody washing. There's ${at}.`, `Water ${forDays(water)}. I'd sooner not get to the end of it and then start looking. There's ${at}.`));
    fetch("food", cook, 9 - food * 1.6, (at, it) => way("food", `Food ${forDays(food)}, if nobody has seconds. There's ${at}.`, `Food ${forDays(food)}. I counted it twice, in case that helped. There's ${at}.`, `I can do a lot with a tin of beans, but I do need the tin. ${it} might have one.`, `Food ${forDays(food)}, and one of those is mostly turnip. There's ${at}.`));
    const ill = by(athome(w).filter((p) => p.sick > 26 || p.hurt > 40), (p) => p.sick + p.hurt * 0.6);
    if (ill) fetch("medicine", nurse?.id === ill.id ? null : nurse, 7.5 - s.medicine * 1.2, (at, it) => way("medicine", `${ill.name}'s ${ill.sick > 26 ? `fever is ${ill.sick > 40 ? "worse" : "no better"}` : "cut's gone hot"}. ${it} might still have something.`, `I've nothing to give ${ill.name} but a wet flannel. There's ${at}.`, ill.sick > 40 ? `${ill.name}'s talking to people who aren't here. ${it} might still have something.` : `${ill.name} says it's nothing. It isn't nothing. There's ${at}.`));
    if (s.timber < 7) fetch("timber", hands, 4.4 - s.timber * 0.3, (at) => way("timber", `There's nothing to mend with. There's ${at}, and nobody ever robs one for the planks.`, `I'm using nails for pegs and pegs for nails. There's ${at}. It's got a floor.`, `I could do with some planks. There's ${at}, and nobody'd miss them.`));
  }
  const low = worst(w), side = low.post === "gate" ? "The gate" : `The ${low.post} side`;
  if (low.health < 55 && !athome(w).some((p) => p.job === "mend")) out.push({ who: (hands ?? eyes)?.id ?? null, much: 7.5 - low.health * 0.08, says: `${way("wall", `${side} won't take many more nights.`, `I leaned on ${side.replace("The", "the")} and it leaned back.`, `You can see daylight through ${side.replace("The", "the")}.`)} ${tie("Somebody ought to mend it", `open:wall:${low.post}`)}.` });
  if (!w.home.works.length) {
    const first = (["tank", "bed", "glass", "radio", "traps", "tower", "well"] as const).find((k) => !costOf(w, k).stop && (k !== "tank" || w.home.yard.tanks < 3) && (k !== "bed" || (w.home.yard.beds < heads(w) * 0.7 && seasonOf(day) !== "winter")) && (k !== "radio" || day > 4) && (k !== "glass" || ["autumn", "winter"].includes(seasonOf(day))));
    const doing = first && tie(first === "tank" ? "putting up another tank" : first === "bed" ? "digging another bed" : first === "glass" ? "getting glass over the beds" : first === "radio" ? "making a radio" : "building something", "open:works");
    if (first) out.push({ who: hands?.id ?? null, much: 3.6, says: way("build", `I could be ${doing}. If anybody wanted.`, `My hands are doing nothing. They could be ${doing}.`, `Say the word, and I'll be out there ${doing}.`) });
  }
  if (bedsOf(w) < heads(w)) out.push({ who: cook?.id ?? null, much: 3.4, says: `${way("beds", "There's people sleeping in the pews.", "Somebody slept on the altar last night, and they were glad of it.", "It's three to a pew, and one of them kicks.")} ${tie("We need more room", "open:works")}.` });
  // something somebody's seen put away, or somebody: they can't leave it alone
  const saw = early && !w.parties.length ? stillThere(w) : null;
  if (saw) {
    const boy = !saw.what.there, who = here.find((p) => p.id === saw.by) ?? here.find((p) => p.chip) ?? nosy, at = tie(`${PLACE[saw.place].called} ${PLACE[saw.place].where}`, `go:place:${saw.place}:${boy ? "anything" : saw.what.good}`);
    out.push({ who: who?.id ?? null, much: boy ? 6.4 : 4.5, out: true, says: saw.by === w.leader ? `You said about ${at}. ${saw.what.told}` : way("saw", `I keep thinking about ${at}. ${saw.what.told}`, `${saw.what.told} That's ${at}. I'd know it if I was stood in it.`) });
  }
  const lock = early && !w.parties.length ? toStart(w) : null;
  if (lock) out.push({ who: nosy?.id ?? hands?.id ?? null, much: 4.3, out: true, says: way("lock", `That key's got a little picture stamped on it. ${lock.kind === "power" ? "A lightning bolt" : "A tap"}. ${tie(`There's ${whereIs(lock.id)}`, `go:place:${lock.id}:look`)}.`, `I keep taking that key down off the hook to look at it. ${lock.kind === "power" ? "It's for something with cables" : "It's for something with pipes"}. ${tie(`There's ${whereIs(lock.id)}`, `go:place:${lock.id}:look`)}, and nobody's ever been in.`) });
  const smoke = Object.values(w.camps).find((c) => c.met === 1 && !c.gone && (c.last.looked == null || w.t - c.last.looked > 24 * 6));
  if (smoke && day > 1 && early) out.push({ who: eyes?.id ?? null, much: 3.2, out: true, says: `${GROUNDS[smoke.id].smoke} ${tie("Somebody ought to go and say hello", `go:camp:${smoke.id}:talk`)}.` });
  if (w.found.length >= 2 && !w.tied.length) out.push({ who: nosy?.id ?? null, much: 2.6, says: `Come and look at ${tie("what's on the table", "open:found")}. It's probably nothing.` });
  if (day > 2 && day < 40 && early && !w.parties.length && !smoke && !Object.values(w.camps).some((c) => c.met)) out.push({ who: eyes?.id ?? null, much: 3.3, out: true, says: `${way("others", "We can't be the only ones who thought of building a wall.", "There's got to be somebody else. It's a big town.", "I heard a bell last night, and it wasn't ours.")} ${tie("Somebody should have a look round", "go:look")}.` });
  if (day < 3 && early && !w.parties.length) out.push({ who: eyes?.id ?? null, much: 2.2, out: true, says: `We've never been past the end of the road. ${tie("Somebody should have a look round", "go:look")}.` });
  return out.filter((x) => x.much > 1).sort((a, b) => b.much - a.much);
}
const PRESSING = 4.4;
/** What somebody's just said, in answer to you or to nobody in particular, while it's still fresh. */
export function justSaid(w: World): Note | null {
  if (!w.passing?.says || w.t - w.passing.at > 1.5) return null;
  const g = w.parties.find((p) => p.people.includes(w.passing!.who ?? ""));
  const who = w.passing.who && w.people[w.passing.who] ? w.passing.who : w.passing.camp ? (w.camps[w.passing.camp]?.leader ?? null) : null;
  return { who, where: who ? `${w.people[who].name}${g ? `, ${whereabouts(w, g)}` : ""}` : "", words: w.passing.says, party: g?.id };
}
/** Whose face goes on the note when nothing's being asked, and what they say. */
export function idle(w: World): Note | null {
  const now = justSaid(w);
  if (now) return now;
  const dark = isDark(w.t), part = partOf(w.t).at, all = ideas(w), gone = afterwards(w);
  // the day somebody's gone nobody talks about water tanks
  if (gone && !(all[0]?.much > 8.5)) return gone;
  // first thing, whatever's most pressing. By day the next thing down if that's pressing too, and otherwise mostly talk.
  // What can wait gets its turn as well, a different one each day: going somewhere before noon, and things to do about
  // the place towards evening, so that nothing's never brought up
  const day = dayOf(w.t), low = all.slice(1).filter((i) => i.much <= PRESSING), away = low.filter((i) => i.out), about = low.filter((i) => !i.out), hot = (i?: Idea) => (i && i.much > PRESSING ? i : null);
  const x = part === 11 ? (hot(all[1]) ?? (away.length && day % 2 ? away[(day >> 1) % away.length] : null)) : part === 14 ? hot(all[0]) : part === 17 ? (hot(all[0]) ?? (about.length ? about[day % about.length] : null)) : (all[0] ?? null), watch = dark ? athome(w).filter((p) => p.job === "watch") : [];
  // after dark it's whoever's on the wall that has something to say, unless something's urgent
  if (watch.length && (!x || x.much < 6.5)) {
    const n = outsideNow(w), k = hashSeed(w.seed, `night${dayOf(w.t)}/${part}`) >>> 0, p = watch[k % watch.length];
    return { who: p.id, where: p.name, words: n < 1 ? "Nothing. Not one of them. I don't know that I like it." : n < 2 ? "Just the one out there. It's not doing anything. I'd like it more if it did." : capitals(atNight(w, part).replace("{n}", roughly(n))) };
  }
  const y = x ?? (dark ? null : byDay(w, part)) ?? all[0];
  return y ? { who: y.who, where: y.who ? w.people[y.who].name : "", words: y.says } : null;
}
/** The rest of the day somebody's died, and the morning after: whoever was closest to them. */
function afterwards(w: World): Note | null {
  const p = Object.values(w.people).filter((q) => q.dead && q.camp === "home" && w.t - q.dead.at < 17).sort((a, b) => b.dead!.at - a.dead!.at)[0], home = athome(w).filter((q) => !isChild(w, q) && !abed(q));
  if (!p || !home.length) return null;
  const like = (q: Person) => w.bonds[bondKey(p.id, q.id)]?.like ?? 0, by = home.sort((a, b) => like(b) - like(a))[partOf(w.t).at % 2 ? Math.min(1, home.length - 1) : 0];
  return { who: by.id, where: by.name, words: nextOf(said.gone, hashSeed(w.seed, p.id), Math.floor(w.t / 3)).replaceAll("{name}", p.name) };
}
/** Nothing's wrong and nothing's wanted: what people say anyway, about the weather and each other. */
function byDay(w: World, part: number): { who: string; says: string } | null {
  const day = dayOf(w.t), k = hashSeed(w.seed, `day${day}/${part}`) >>> 0, up = athome(w).filter((p) => !abed(p) && p.id !== w.leader && ageOf(w, p) > 11);
  if (up.length < 2) return null;
  const who = up[k % up.length], other = up.filter((p) => p !== who)[(k >>> 8) % (up.length - 1)], sky = weatherOf(w, day), turn = (l: readonly string[], n: number) => nextOf(l, hashSeed(w.seed, l[0]), n);
  const weather = sky.sky === "rain" ? said.day_rain : sky.sky === "storm" ? said.day_storm : sky.sky === "dust" ? said.day_dust : lying(w, day) ? said.day_snow : sky.heat > 29 ? said.day_hot : sky.heat < 5 ? said.day_cold : null;
  const theirs = [...(w.flags.dog ? [said.day_dog] : []), ...(w.flags.bees && sky.heat > 12 ? [said.day_bees] : [])];
  // the weather at midday every other day, whoever lives with us once in a while, and otherwise nothing in particular
  const l = weather && part === 11 && day % 2 === 0 ? weather : theirs.length && part === 17 && day % 5 === 0 ? theirs[(day / 5) % theirs.length] : !weather && sky.heat > 15 && part === 14 && day % 4 === 0 ? said.day_warm : said.day;
  const line = turn(l, l === said.day ? day * 3 + Math.floor((part - 11) / 3) : l === said.day_warm ? day / 4 : day);
  return { who: who.id, says: capitals(line.replaceAll("{who}", other.name).replace("{day}", WEEK[(((day + 3) % 7) + 7) % 7])) };
}
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** What there is to say for yourself on the wall: once a night it's the weather, when there's any to speak of. */
function atNight(w: World, at: number): string {
  const h = hourOf(w.t), night = dayOf(w.t - 12), late = h > 1 && h < 6, sky = weatherOf(w, dayOf(w.t)), n = night * 2 + (at === 23 ? 1 : 0), turn = (l: readonly string[], x: number) => nextOf(l, hashSeed(w.seed, l[0]), x);
  const special = !w.home.lit ? said.night_dark : sky.sky === "rain" ? said.night_rain : sky.sky === "storm" ? said.night_storm : sky.sky === "snow" || lying(w, dayOf(w.t)) ? said.night_snow : sky.heat < 6 ? said.night_frost : sky.heat > 27 ? said.night_hot : null;
  if (special && at === [20, 23, 2][night % 3]) return turn(special, night);
  return late ? turn(said.small_hours, night) : turn(said.night, n);
}
export { cap, inWords, light, whereTo };
