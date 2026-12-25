// The sentence that sends people out, and what it would mean. Every tied word in it can be touched to change it.
import type { Plan } from "../game/types";
import { dayOf, isDark, light, lying, weatherOf, type Sky } from "../world/calendar";
import { knowRounds, likeOf, robbedLately, theyAre } from "../world/camps";
import { couldCome, shareSays } from "../world/lent";
import { GROUNDS, KINDS, PLACE } from "../world/content";
import { POST_GIVES } from "../world/home";
import { inside } from "../world/land";
import { ageOf, athome, canGo, isMachine } from "../world/people";
import { heldBy } from "../world/held";
import { emptied, partyPeople, promises } from "../world/places";
import { MORNINGS } from "../world/mornings";
import { knownThere, passOdds, wouldPass } from "../world/spies";
import { streetAt } from "../world/streets";
import { hoursTo, reckon, standAt, wayTo } from "../world/trips";
import type { For, Good, How, Lent, Party, Person, Trouble, World } from "../world/types";
import { CALLED, amounts, called, cap, hours, inWords, listed, roughly } from "../world/words";
import { tie, words, type Block, type Choice, type Face, type Sheet, type Words } from "./blocks";
import { clock } from "./home";
import { besideYou, state } from "./people";

export const HOWS: { how: How; says: string; long: string }[] = [
  { how: "quietly", says: "quietly", long: "slower, and lighter bags" },
  { how: "as usual", says: "at a walk", long: "not hiding, not hurrying" },
  { how: "for everything", says: "and take everything", long: "heavier bags, more noise" },
];
export const TROUBLES: { trouble: Trouble; says: string }[] = [
  { trouble: "call", says: "call me" },
  { trouble: "sort", says: "use their heads" },
  { trouble: "home", says: "come straight home" },
];
const WHY: Partial<Record<For, string>> = {
  anything: "for whatever there is", clear: "to clear it out", look: "to have a look", talk: "to talk", trade: "to trade", raid: "to take what they've got", listen: "to hear what's said", take: "to clear it, and keep it", keys: "for keys and papers",
};
export const whySays = (why: For) => WHY[why] ?? `for ${CALLED[why as Good] ?? why}`;

/** What could be asked of a group going there, likeliest first. */
export function whys(w: World, to: Plan["to"]): For[] {
  if (to.kind === "camp") {
    const c = w.camps[to.id];
    if (c.gone) return ["anything", "look"];
    return c.war != null ? ["talk", "raid", "listen", "look"] : c.met === 2 ? ["talk", "trade", "listen", "look", "raid"] : ["talk", "look"];
  }
  if (to.kind === "spot") return streetAt(to.at[0], to.at[1], 160) ? ["look", "food", "timber", "parts", "medicine", "anything"] : ["look"];
  const p = w.places[to.id], k = KINDS[PLACE[to.id].kind], goods = promises(to.id), out: For[] = [];
  const has = (g: Good) => (p.known < 2 ? true : (p.left[g] ?? 0) >= 1);
  for (const g of goods) if (g !== "papers" && g !== "filters" && has(g)) out.push(g as For);
  if (k.gives.includes("keys") && (p.known < 2 || p.keys.length)) out.push("keys");
  if (!(p.known === 3 && emptied(p))) out.push("anything");
  if (p.known < 3 && !p.mine) out.push("look");
  if (!p.mine && (p.asleep > 0 || p.known < 2)) out.push("clear");
  if (!p.mine && POST_GIVES[PLACE[to.id].kind] && !inside(w.home.ring, PLACE[to.id].middle[0], PLACE[to.id].middle[1])) out.push("take");
  return out.length ? out : ["look"];
}
/** Whoever'd go if nobody said: rested, well, and not all of them. */
export function wouldGo(w: World, n = 3): string[] {
  const l = athome(w).filter((p) => canGo(w, p) && ageOf(w, p) >= 15 && p.hurt < 30 && p.sick < 15 && p.id !== w.leader && !(p.job === "doctor" && athome(w).some((q) => q.sick > 40 || (q.bite && !q.bite.gone))));
  const score = (p: Person) => p.tired + (p.set ? 26 : 0) + (p.job === "watch" ? 9 : 0) - p.stats.speed * 1.5 - p.skills.scouting * 1.5 - (p.job === "rest" ? 8 : 0) + Math.max(0, ageOf(w, p) - 55) * 1.2;
  return l.sort((a, b) => score(a) - score(b)).slice(0, Math.max(2, Math.min(n, l.length - 3))).map((p) => p.id);
}
export function whereTo(w: World, to: Plan["to"]): string {
  if (to.kind === "place") return `${PLACE[to.id].called} ${PLACE[to.id].where}`;
  if (to.kind === "camp") return w.camps[to.id].met ? w.camps[to.id].name : "the smoke";
  const s = streetAt(to.at[0], to.at[1], 160);
  return s ? s.name : "out that way";
}
/** "Mara, Tomas and Wen go to the chemist on Church Street for medicine, quietly. If there's trouble they call me." */
export function sentence(w: World, p: Plan): Words {
  const who = p.people.map((id) => w.people[id]), many = who.length > 1, goes = !who.length ? tie("Nobody", "plan:who") : tie(listed(who.map((x) => x.name)), "plan:who");
  const verb = p.why === "talk" && p.to.kind === "camp" ? (many ? "walk over to" : "walks over to") : p.to.kind === "spot" && p.why !== "look" ? (many ? "go through the houses on" : "goes through the houses on") : many ? "go to" : "goes to";
  const some = w.siege ? [] : couldCome(w, p.to, p.why), along = some.length ? `, ${tie(friendIn(w, p) ? `with ${w.people[p.friend!.who].name}, from ${w.camps[p.friend!.camp].name}` : "on their own", "open:friend")}` : "";
  const load = p.why === "trade" ? `, with ${tie(amounts(p.with) || "nothing to offer", "open:bags")}` : "";
  return `${goes} ${verb} ${tie(whereTo(w, p.to), "plan:to")} ${tie(whySays(p.why), "plan:why")}${load}, ${tie(HOWS.find((h) => h.how === p.how)!.says, "plan:how")}${along}. If there's trouble they ${tie(TROUBLES.find((t) => t.trouble === p.trouble)!.says, "plan:trouble")}.`.replace("they [", many ? "they [" : "they [");
}
/** Whoever's been asked along, if they'd still come: it might not be that sort of trip any more. */
export const friendIn = (w: World, p: Plan): Lent | null => (p.friend && couldCome(w, p.to, p.why).find((l) => l.who === p.friend!.who)) || null;
/** Who'd come with them, and what they'd want for it. */
export function friendPage(w: World, p: Plan): Sheet {
  const l = couldCome(w, p.to, p.why), now = friendIn(w, p);
  return {
    id: "friend", title: "Take somebody of theirs?", under: "They'd be at the gate when you're ready. They won't be told what to do, but they can be asked.",
    blocks: [
      { is: "faces", faces: l.map((x) => ({ who: x.who, name: w.people[x.who].name, says: isMachine(w.people[x.who]) ? "wants nothing" : `wants ${shareSays(x.share).replace(/ of it$/, "")}`, bad: false, on: now?.who === x.who, act: `plan:friend:${x.who}` })) },
      { is: "choices", items: [...l.map((x): Choice => ({ icon: "person", word: `${w.people[x.who].name}, from ${w.camps[x.camp].name}`, says: isMachine(w.people[x.who]) ? "never gets tired, and doesn't say much" : besideYou(w.people[x.who]), act: `plan:friend:${x.who}`, best: now?.who === x.who })), { icon: "door", word: "Nobody. Just us", says: "", act: "plan:friend:none", best: !now }] },
    ],
  };
}
/** What we know about where they're going, in a line. */
export function about(w: World, to: Plan["to"]): string {
  if (to.kind === "camp") {
    const c = w.camps[to.id];
    return c.gone ? "Nobody there any more." : c.met === 2 ? `${cap(c.name)}. ${theyAre(w, to.id)}` : c.met ? GROUNDS[to.id].smoke : "";
  }
  if (to.kind === "spot") return "Houses, mostly.";
  const p = w.places[to.id], says: string[] = [];
  says.push(p.known === 0 ? "Nobody's been near it." : p.known === 1 ? "Seen from the road. Nobody's been in." : p.known === 2 ? (emptied(p) ? "Been in. Nothing much left." : "Been in. There's more in there.") : "Been through every room.");
  if (p.mine) says.push("It's ours.");
  else if (p.heard != null) says.push(p.asleep < 1 && p.known > 1 ? "Nothing asleep in there, last time." : p.heard ? `${cap(roughly(p.heard))} asleep in there, last anybody heard.` : "Not a sound from it.");
  if (p.told) says.push(MORNINGS[p.told.what].told);
  if (p.loud > 45) says.push("The street's all stirred up.");
  if (KINDS[PLACE[to.id].kind].watched && p.known) says.push("There's a light on.");
  return says.join(" ");
}
/** What going out in it means. */
const OUT: Partial<Record<Sky, string>> = { rain: "In the rain. You don't hear them, and they don't hear you.", storm: "In this? Nothing'll hear them. Nobody'll see them, either.", scorch: "In this heat. Even the dead have more sense.", dust: "In the dust. They'd want to hold on to each other." };
/** When they'd be back, what they could carry and how likely they are to wake something. */
export function facts(w: World, p: Plan): { says: string; bad: boolean }[] {
  const r = reckon(w, { ...p, friend: friendIn(w, p) }), out: { says: string; bad: boolean }[] = [];
  if (r.stop) return [{ says: `${cap(r.stop)}.`, bad: true }];
  const tomorrow = dayOf(r.due) > dayOf(w.t), n = p.people.length;
  out.push({ says: `Back ${tomorrow ? "tomorrow, " : ""}about ${clock(r.due % 24)}${r.dark && !isDark(w.t) ? ", after dark" : ""}.`, bad: r.dark });
  const sky = weatherOf(w, dayOf(w.t)).sky, out_ = lying(w, dayOf(w.t)) ? "In the snow. Everybody'll see where they went." : OUT[sky];
  if (out_) out.push({ says: out_, bad: sky === "scorch" || sky === "dust" });
  if (p.to.kind !== "camp" || p.why === "trade" || p.why === "raid") if (!["look", "talk", "clear", "take", "listen"].includes(p.why)) out.push({ says: `Room in the ${n > 1 ? "bags" : "bag"} for ${Math.round(r.carry)} or so.`, bad: false });
  if (p.to.kind === "place" && w.places[p.to.id].asleep > 0 && p.why !== "look") out.push({ says: r.wake > 0.55 ? "They'll wake something." : r.wake > 0.3 ? "They might wake something." : r.wake > 0.12 ? "They probably won't wake anything." : "They won't be heard.", bad: r.wake > 0.55 });
  const f = friendIn(w, p);
  if (f && f.share && p.why !== "look") out.push({ says: `${w.people[f.who].name} takes home ${shareSays(f.share)}.`, bad: false });
  const left = athome(w).filter((x) => canGo(w, x) && !p.people.includes(x.id)).length;
  if (left < 3) out.push({ says: left ? `Only ${inWords(left)} left who could hold the wall.` : "Nobody left who could hold the wall.", bad: true });
  if (p.why === "listen") {
    const c = w.camps[p.to.id], who = p.people.map((id) => w.people[id]), known = who.filter((x) => knownThere(w, c.id, x)), odds = passOdds(w, c.id, who, "ears", r.dark && isDark(w.t));
    if (n > 1) out.push({ says: `${cap(inWords(n))} new faces are harder to miss than one.`, bad: true });
    if (known.length) out.push({ says: `They know ${known.length > 1 ? "their faces" : `${known[0].name}'s face`} there.`, bad: true });
    else if (n === 1 && c.temper !== "machines") out.push({ says: odds > 0.8 ? "Nobody'd look twice." : odds > 0.6 ? "Somebody might ask who they are." : "Somebody's going to ask who they are.", bad: odds < 0.55 });
    if (robbedLately(w, c)) out.push({ says: "They've been robbed lately. They're looking at everybody.", bad: true });
  }
  if (p.why === "raid") {
    const mine = heldBy(w, p.to.id);
    if (knowRounds(w, p.to.id)) out.push({ says: "We know who walks where.", bad: false });
    if (mine.length) out.push({ says: `They've got ${listed(mine.map((x) => x.name))} in there.`, bad: false });
    out.push({ says: "There's no taking this back.", bad: true });
  }
  return out;
}
/** Everyone who's here, to be picked or not. */
export function toPick(w: World, p: Plan): Face[] {
  return athome(w).filter((x) => ageOf(w, x) >= 12).sort((a, b) => Number(p.people.includes(b.id)) - Number(p.people.includes(a.id)) || Number(canGo(w, b)) - Number(canGo(w, a)) || a.tired - b.tired).map((x) => {
    const s = state(w, x), ok = canGo(w, x);
    return { who: x.id, name: x.name, says: s.bad ? s.says : x.tired > 55 ? "tired" : s.says, bad: s.bad || !ok, on: p.people.includes(x.id), off: !ok, act: `plan:who:${x.id}` };
  });
}
/** What goes in the bags, when they're going to trade. */
export function bagsPage(w: World, p: Plan): Sheet {
  const c = w.camps[p.to.id], s = w.home.stores, keep = (g: Good) => Math.floor(s[g] - (p.with[g] ?? 0)), goods = (["food", "water", "medicine", "timber", "charge", "rounds", "parts", "filters", "plm", "papers"] as Good[]).filter((g) => s[g] >= 1);
  return {
    id: "bags", title: `What do we take to ${c.name}?`, under: p.people.length ? `Room in the bags for ${Math.round(reckon(w, p).carry)} or so.` : "Nobody's going yet.",
    blocks: [{ is: "piles", from: "ours", piles: goods.map((g) => ({ good: g, name: cap(CALLED[g]), n: p.with[g] ?? 0, act: `plan:with:${g}`, off: keep(g) < 1 && !(p.with[g] ?? 0) })) }, words(`Touch to put more in. ${tie("Take it all out", "plan:with:none")}`, { soft: true })],
  };
}

// ------------------------------------------------------------------------------------------ a group that's out
/** Where they are, in words. */
export function whereabouts(w: World, g: Party): string {
  const to = whereTo(w, g.to);
  if (g.holds) return "behind a door that shuts, till it's light";
  if (g.rush) return "running for home";
  if (g.state === "there") return g.to.kind === "camp" ? `with ${to}` : g.to.kind === "spot" ? `on ${to}` : `at ${PLACE[g.to.id].called}`;
  return g.state === "out" ? `on the way to ${g.to.kind === "place" ? PLACE[g.to.id].called : to}` : "coming home";
}
/** Who's in a group, as far as anybody at home knows: if none of them's coming back, nobody knows that yet. */
export function setOut(w: World, g: Party): Person[] {
  const l = partyPeople(w, g);
  return l.length ? l : (g.all ?? []).map((x) => w.people[x]).filter(Boolean);
}
export function partyPage(w: World, id: string): Sheet | null {
  const g = w.parties.find((x) => x.id === id);
  if (!g) return null;
  const people = setOut(w, g), lead = people[0], there = lead && !lead.dead, got = there ? amounts(g.got) : "", tomorrow = dayOf(g.due) > dayOf(w.t), items: Choice[] = [], late = w.t > g.due + 0.5;
  if (!lead) return null;
  if (there) items.push({ icon: "walk", word: "Walk with them", says: "street by street", act: `walk:${id}`, best: true });
  if (g.state !== "back") items.push({ icon: "home", word: "Call them home", says: w.radio ? "by radio" : "no way to reach them without one", act: `party:${id}:home`, off: !w.radio });
  if (late && !isDark(w.t)) items.push({ icon: "eye", word: "Go and look for them", says: "somebody has to", act: `go:spot:${Math.round(standAt(g.to)[0])}:${Math.round(standAt(g.to)[1])}` });
  const blocks: Block[] = [
    { is: "faces", faces: people.map((p) => ({ who: p.id, name: p.name, says: there && state(w, p).bad ? state(w, p).says : p === lead ? "leads" : "", bad: there && state(w, p).bad, act: `open:person:${p.id}` })) },
    words(`${cap(whereabouts(w, g))}. ${late ? `*They should have been back by ${clock(g.due)}.*` : `Back ${tomorrow ? "tomorrow, " : ""}about ${clock(g.due)}.`}`),
    ...(got ? [words(`Carrying ${got}.`)] : []),
    { is: "choices", items },
  ];
  return { id: `party:${id}`, title: called(people), under: `${cap(whySays(g.why))}, ${HOWS.find((h) => h.how === g.how)!.says}.`, blocks };
}
/** How far along they are, 0 to 1, from the gate to where they're going (and back). */
export function along(w: World, g: Party, ahead = 0): number {
  const u = Math.max(0, Math.min(1, (w.t + ahead - g.since) / Math.max(0.05, g.far)));
  return g.state === "out" ? u : g.state === "there" ? 1 : (1 - u) * (g.turned ?? 1);
}
export { hoursTo, wayTo, light, hours, likeOf, wouldPass };
