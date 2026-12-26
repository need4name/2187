// Everything the game says about one person: under their face, and on their own page.
import { biteLeft } from "../world/fights";
import { dateOf, dayOf } from "../world/calendar";
import { IMPLANTS, MARKS, PASTS, PLACE, WOUNDS } from "../world/content";
import { afterDark } from "../world/home";
import { canFit, doctorFor, fitOdds } from "../world/lives";
import { lastOne } from "../world/metal";
import { shareSays } from "../world/lent";
import { abed, ageOf, athome, canGo, heavy, isChild, isMachine, ours, skill, stat } from "../world/people";
import { bond } from "../world/ties";
import { SKILLS, STATS, type Implant, type Job, type Nature, type Person, type Skill, type Stat, type World } from "../world/types";
import { cap, inWords, isAre, likely, listed } from "../world/words";
import { head, tie, words, type Block, type Choice, type Face, type Sheet } from "./blocks";

export const JOBS: { job: Job; word: string; now: string; icon: string; says: string }[] = [
  { job: "watch", word: "Keep watch", now: "on watch", icon: "eye", says: "nights on the wall" },
  { job: "mend", word: "Mend", now: "mending", icon: "wall", says: "wherever it's worst" },
  { job: "build", word: "Build", now: "building", icon: "tools", says: "whatever's started" },
  { job: "grow", word: "Mind the beds", now: "gardening", icon: "plant", says: "so there's food" },
  { job: "doctor", word: "Nurse", now: "nursing", icon: "medicine", says: "the hurt and the sick" },
  { job: "make", word: "Make things", now: "making", icon: "rounds", says: "rounds and filters" },
  { job: "train", word: "Practise", now: "practising", icon: "blade", says: "fighting, shooting" },
  { job: "study", word: "Study", now: "reading", icon: "papers", says: "what's been found" },
  { job: "teach", word: "Teach", now: "teaching", icon: "talk", says: "the young ones" },
  { job: "talk", word: "Go round", now: "about", icon: "person", says: "a word with everyone" },
  { job: "rest", word: "Rest", now: "resting", icon: "sun", says: "they've earned it" },
];
const nowAt = (j: Job) => JOBS.find((x) => x.job === j)!.now;

/** After dark nobody's digging. */
function atNight(w: World, p: Person): string | null {
  const at = afterDark(w, p);
  if (at === "wall") return p.job === "watch" ? null : "on the wall";
  if (!at || p.job === "watch" || (p.job === "doctor" && athome(w).some((q) => q.id !== p.id && abed(q)))) return null;
  return at === "fire" ? "by the fire" : at === "bed" ? "asleep" : "indoors";
}
/** In a word, how somebody is or what they're at: what goes under their face. */
export function state(w: World, p: Person): { says: string; bad: boolean } {
  if (p.bite && !p.bite.gone && p.bite.known) return { says: "bitten", bad: true };
  if (p.sick > 30) return { says: "fever", bad: true };
  if (p.hurt > 42) return { says: "hurt", bad: true };
  if (p.strain > 80) return { says: "not right", bad: true };
  if (p.away) return p.away.why === "held" ? { says: "held", bad: true } : { says: "away", bad: false };
  const age = ageOf(w, p), night = atNight(w, p);
  if (age < 3) return { says: "a baby", bad: false };
  if (night) return { says: night, bad: false };
  if (age < 8) return { says: "playing", bad: false };
  if (isChild(w, p)) return { says: "errands", bad: false };
  if (p.tired > 78) return { says: "worn out", bad: false };
  if (heavy(w, p) && (p.job === "rest" || !p.set)) return { says: "expecting", bad: false };
  if (p.sick > 8) return { says: "better", bad: false };
  if (p.job === "rest") return { says: p.tired > 40 ? "resting" : "free", bad: false };
  return { says: nowAt(p.job), bad: false };
}
export const face = (w: World, id: string, more: Partial<Face> = {}): Face => {
  const p = w.people[id], s = state(w, p);
  return { who: id, name: p.name, says: s.says, bad: s.bad, act: `open:person:${id}`, ...more };
};

const NATURE: Record<Nature, [string, string, string, string]> = {
  brave: ["frightened of most things", "careful", "brave", "scared of nothing"],
  kind: ["cruel, given the chance", "hard", "kind", "too kind"],
  generous: ["greedy", "counts it twice", "generous", "gives it all away"],
  honest: ["a liar", "slippery", "straight", "couldn't lie to save them"],
  patient: ["goes off like a match", "quick-tempered", "patient", "would wait for ever"],
  loyal: ["for sale", "keeps a bag packed", "loyal", "would die for this place"],
};
/** What they're like, in the two or three words anybody would use. */
export function likeWords(p: Person): string {
  const l = (Object.keys(NATURE) as Nature[]).filter((n) => p.nature[n]).sort((a, b) => Math.abs(p.nature[b]) - Math.abs(p.nature[a])).slice(0, 3);
  return l.length ? listed(l.map((n) => (n === "loyal" && p.nature.loyal === 2 && p.camp !== "home" ? "would die for theirs" : NATURE[n][p.nature[n] < 0 ? p.nature[n] + 2 : p.nature[n] + 1]))) : "hard to say what they're like";
}
/** What people say they're like to have beside you in a dark shop: the same things src/inside/friend.ts goes by. */
export function besideYou({ nature: n }: Person): string {
  const all: [boolean, string][] = [
    [n.honest < 0 || n.loyal < 0, "count the spoons after"], [n.brave < 0, "won't stop if it goes wrong"], [n.generous < 0 && n.patient <= 0, "takes it with both arms"],
    [n.patient < 0, "can't leave a shut door alone"], [n.loyal > 0, "last out of anywhere"], [n.brave > 0, "won't run"],
  ];
  return listed(all.filter(([is]) => is).slice(0, 2).map(([, says]) => says)) || "nobody's got a bad word to say";
}
const DOING: Record<Skill, string> = {
  lockwork: "locks", climbing: "climbing", medicine: "medicine", building: "building", shooting: "shooting", fighting: "fighting", scavenging: "finding things", hacking: "getting into machines", bargaining: "driving a bargain", scouting: "going quietly", machines: "how things work",
};
/** What they can do, best first: "Good at building and climbing. Learning about locks." */
export function skillWords(w: World, p: Person): string {
  const at = SKILLS.map((k) => ({ k, v: skill(w, p, k) })).filter((x) => x.v >= 0.9).sort((a, b) => b.v - a.v), says: string[] = [];
  for (const [from, to, how] of [[7.5, 99, "Nobody better at"], [4.5, 7.5, "Good at"], [2.3, 4.5, "Handy at"], [0.9, 2.3, "Knows a bit about"]] as const) {
    const l = at.filter((x) => x.v >= from && x.v < to).slice(0, 4).map((x) => DOING[x.k]);
    if (l.length && says.length < 3) says.push(`${how} ${listed(l)}.`);
  }
  return says.join(" ") || "Nothing they'd call a trade. Yet.";
}
export const STAT_WORD: Record<Stat, string> = { strength: "Strength", speed: "Speed", toughness: "Toughness", senses: "Senses", hands: "Hands", wits: "Wits", nerve: "Nerve", charm: "Charm" };

/** How their body's doing, in as few words as will do. */
export function health(w: World, p: Person): { words: string; bad: boolean }[] {
  const out: { words: string; bad: boolean }[] = [], name = p.name;
  if (p.bite && !p.bite.gone && p.bite.known) {
    const left = biteLeft(w, p), since = Math.floor((w.t - p.bite.at) / 24);
    out.push({ words: `Bitten on the ${p.bite.where}, ${since < 1 ? "today" : since === 1 ? "yesterday" : `${inWords(since)} days ago`}. ${left < 1 ? "There isn't long." : `${cap(inWords(Math.max(1, Math.round(left))))} ${Math.round(left) === 1 ? "day" : "days"}, if they're lucky.`}`, bad: true });
  } else if (p.bite?.gone) out.push({ words: `Bitten once. It was cut out in time.`, bad: false });
  if (p.sick > 60) out.push({ words: "Burning up. Doesn't always know who's in the room.", bad: true });
  else if (p.sick > 30) out.push({ words: "A fever, and it isn't going down by itself.", bad: true });
  else if (p.sick > 8) out.push({ words: "Getting over a fever.", bad: false });
  const wounds = p.wounds.map((x) => WOUNDS[x.what]?.name).filter(Boolean);
  if (wounds.length) out.push({ words: `${cap(listed([...new Set(wounds)]))}.`, bad: p.hurt > 42 });
  if (p.hurt > 70) out.push({ words: "In a bad way.", bad: true });
  else if (p.hurt > 42) out.push({ words: "Hurt. Shouldn't be going anywhere.", bad: true });
  else if (p.hurt > 15) out.push({ words: "On the mend.", bad: false });
  if (p.tired > 78) out.push({ words: "Asleep standing up.", bad: true });
  else if (p.tired > 55) out.push({ words: "Tired.", bad: false });
  if (p.strain > 80) out.push({ words: "Something's going to give.", bad: true });
  else if (p.strain > 55) out.push({ words: "Hasn't laughed for a while.", bad: false });
  if (p.cope) out.push({ words: { drink: "Drinks. More than they say.", rage: "Hits things. People, sometimes.", alone: "Doesn't talk to anybody any more.", plm: "On PLM.", leaves: "Sleeps by the gate, with a bag." }[p.cope] ?? "", bad: true });
  if (p.baby) out.push({ words: `Expecting. ${p.baby.due - w.t < 24 * 40 ? "Any week now." : p.baby.due - w.t < 24 * 120 ? "It shows." : "Hardly shows."}`, bad: false });
  if (!out.length) out.push({ words: `${name}'s well.`, bad: false });
  return out;
}

/** The people who matter to them, one way or the other. */
export function tiesWords(w: World, p: Person): string[] {
  const link = (id: string) => (w.people[id].camp === "home" ? tie(w.people[id].name, `open:person:${id}`) : w.people[id].name), out: string[] = [];
  const all = Object.entries(w.bonds).filter(([k]) => k.split("|").includes(p.id)).map(([k, b]) => ({ q: w.people[k.split("|").find((x) => x !== p.id)!], b })).filter((x) => x.q && !x.q.dead && (x.q.camp === "home" || x.b.tie));
  const by = (t: string) => all.filter((x) => x.b.tie === t).sort((a, b) => b.b.like - a.b.like);
  const since = (t: number) => (w.t - t < 24 * 20 ? "" : ` since ${dateOf(dayOf(t)).month}`);
  for (const x of by("together")) out.push(`Together with ${link(x.q.id)}${since(x.b.since)}.`);
  const parents = (p.parents ?? []).filter((id) => w.people[id]), born = Object.values(w.people).filter((q) => q.parents?.includes(p.id) && !q.dead);
  if (parents.length) out.push(`Child of ${listed([...new Set(parents)].map((id) => (w.people[id].dead ? w.people[id].name : link(id))))}.`);
  if (born.length) out.push(`${born.length > 1 ? "Children" : "One child"}: ${listed(born.map((q) => link(q.id)))}.`);
  if (by("close").length) out.push(`Something between them and ${listed(by("close").map((x) => link(x.q.id)))}.`);
  if (by("friends").length) out.push(`Friends with ${listed(by("friends").slice(0, 4).map((x) => link(x.q.id)))}.`);
  if (by("enemies").length) out.push(`Won't sit with ${listed(by("enemies").slice(0, 3).map((x) => link(x.q.id)))}.`);
  if (by("over").length && !by("together").length) out.push(`Used to be with ${by("over")[0].q.name}.`);
  if (!out.length) {
    const l = all.filter((x) => x.b.like > 14).sort((a, b) => b.b.like - a.b.like)[0];
    out.push(l ? `Gets on with ${link(l.q.id)}.` : "Keeps to themselves, so far.");
  }
  return out;
}

export const metalSays = (i: Implant) => `${cap(IMPLANTS[i.kind].name)}. ${i.make}, ${IMPLANTS.grades[i.grade]}.`;
/** What it's for: some of them do something more, if they're any good. */
export const metalDoes = (i: Implant) => (i.grade > 0 && IMPLANTS[i.kind].better) || IMPLANTS[i.kind].says;
/** What's known about it, past what's stamped on the side: from having it in bits, or from the last one like it. */
export function metalKnown(w: World, i: Implant): string {
  const lies = IMPLANTS[i.kind].lies, l: string[] = [];
  if (i.told) l.push(lies ? "It doesn't cool anything. It only says it does." : "It really does cool.");
  if (i.sure && !(i.told && lies)) l.push(i.odd ? "It isn't only doing what it says." : "It does what it says, and nothing else.");
  else if (i.looked && !i.told) l.push("Nobody could find anything wrong with it.");
  const past = lastOne(w, i);
  if (past) l.push(past);
  return l.join(" ");
}

/** Somebody else's: only what anybody walking beside them could tell. */
function theirsPage(w: World, p: Person): Sheet {
  const c = w.camps[p.camp], g = w.parties.find((q) => q.friend?.who === p.id), it = isMachine(p), age = Math.floor(ageOf(w, p)), blocks: Block[] = [];
  blocks.push({ is: "portrait", who: p.id, words: it ? `Comes from ${c.name}. Nobody's asked how old it is.` : `From ${c.name}. ${cap(inWords(Math.round(age / 5) * 5))} or so.`, soft: it ? "" : `${cap(likeWords(p))}.` });
  if (p.dead) return { id: `person:${p.id}`, title: p.name, blocks: [...blocks, words(`Died on ${dateOf(dayOf(p.dead.at)).says}.`)] };
  if (!it) for (const h of health(w, p)) blocks.push(words(h.words, { bad: h.bad }));
  if (g) blocks.push(words(`Out with ${listed(g.people.filter((x) => x !== p.id).map((x) => w.people[x].name))}, for ${shareSays(g.friend!.share)}. ${tie("Look for them", `look:party:${g.id}`)}`));
  if (!it) for (const m of p.marks) if (MARKS[m] && !MARKS[m].hidden) blocks.push(words(`**${MARKS[m].name}.** ${MARKS[m].says}`));
  return { id: `person:${p.id}`, title: p.name, blocks };
}
export function personPage(w: World, id: string): Sheet {
  if (w.people[id].camp !== "home" && !w.people[id].away && w.camps[w.people[id].camp]) return theirsPage(w, w.people[id]);
  const p = w.people[id], age = Math.floor(ageOf(w, p)), past = PASTS[p.past], lead = p.id === w.leader, blocks: Block[] = [], child = isChild(w, p);
  const years = age < 1 ? "Not a year old yet" : `${cap(inWords(age))}`;
  blocks.push({
    is: "portrait", who: id,
    words: `${years}. ${p.past === "homeborn" ? (p.parents ? "Born behind this wall" : "Came to us with a frying pan") : p.past === "child" ? "A child when it stopped" : `${cap(past.says)}, before`}.`,
    soft: `${child ? "" : `${cap(likeWords(p))}. `}${lead ? "Leads us. " : ""}${p.chip ? "Chipped." : ""}`.trim(),
  });
  if (p.dead) return { id: `person:${id}`, title: p.name, blocks: [...blocks, words(`Died on ${dateOf(dayOf(p.dead.at)).says}.`)] };
  for (const h of health(w, p)) blocks.push(words(h.words, { bad: h.bad }));

  if (p.away?.why === "held") blocks.push(words(`*${cap(w.camps[p.away.camp]?.name ?? "Somebody")} ${isAre(w.camps[p.away.camp]?.name ?? "") === "are" ? "have" : "has"} got ${p.name}, since ${dateOf(dayOf(p.away.since)).says}.*`), { is: "choices", items: [{ icon: "person", word: "See about it", says: "ask what they want", act: `open:camp:${p.away.camp}`, best: true }] });
  else if (p.away) blocks.push(words(`Living with ${w.camps[p.away.camp]?.name ?? "somebody else"} since ${dateOf(dayOf(p.away.since)).says}.`));
  else if (p.out) blocks.push(words(`Out, just now. ${tie("Look for them", `look:party:${p.out}`)}`));
  else if (!child) {
    const now = JOBS.find((x) => x.job === p.job)!;
    blocks.push(words(p.job === "rest" && abed(p) ? `${p.name} is ${tie("in bed", `open:jobs:${id}`)}, and ought to stay there.` : `${p.name} is ${tie(now.now === "about" ? "going round talking to people" : now.now, `open:jobs:${id}`)}. ${p.set ? `You asked them to. ${tie("Let them choose", `job:${id}:free`)}` : "They chose that themselves."}`));
  }
  blocks.push({ is: "string" });
  if (!child) {
    blocks.push(words(skillWords(w, p)));
    blocks.push({ is: "knots", rows: STATS.map((s) => ({ word: STAT_WORD[s], n: Math.round(stat(w, p, s)), of: 10 })) });
  }
  for (const m of p.marks) if (MARKS[m] && !MARKS[m].hidden) blocks.push(words(`**${MARKS[m].name}.** ${MARKS[m].says}`));
  blocks.push({ is: "string" });
  for (const t of tiesWords(w, p)) blocks.push(words(t));
  if (p.implants.length) {
    blocks.push(head("What's been fitted"));
    for (const i of p.implants) blocks.push(words(`${metalSays(i)} ${metalDoes(i)} ${metalKnown(w, i)}`.trim()));
  }
  const could = w.home.implants.map((i, k) => ({ i, k })).filter(({ i }) => !canFit(w, p, i));
  if (could.length && !p.out && !p.away && !child) blocks.push(words(`There's metal in the stores that would fit. ${tie("Have a look", `open:fit:${id}`)}`, { soft: true }));
  return { id: `person:${id}`, title: p.name, under: undefined, blocks };
}

/** What you could put them on. */
export function jobsPage(w: World, id: string): Sheet {
  const p = w.people[id];
  const items: Choice[] = JOBS.filter((j) => j.job !== "teach" || ours(w).some((q) => ageOf(w, q) < 18)).map((j) => ({ icon: j.icon, word: j.word, says: j.says, act: `job:${id}:${j.job}`, best: p.job === j.job }));
  items.push({ icon: "person", word: "Whatever they like", says: "they'll find something useful", act: `job:${id}:free` });
  return { id: `jobs:${id}`, title: `What should ${p.name} do?`, blocks: [{ is: "portrait", who: id, words: skillWords(w, p), soft: cap(likeWords(p)) + "." }, { is: "choices", items }] };
}
/** Metal from the stores, and what the doctor thinks of putting it in them. */
export function fitPage(w: World, id: string): Sheet {
  const p = w.people[id], d = doctorFor(w, p), items: Choice[] = w.home.implants.map((i, k) => {
    const no = canFit(w, p, i);
    return { icon: "implant", word: metalSays(i), says: no ?? `${metalDoes(i)} ${metalKnown(w, i) || (i.looked ? "" : "Nobody's had a proper look at it.")} It'd ${words2(fitOdds(w, p, i, d))}.`.replace("  ", " "), act: `fit:${id}:${k}`, off: !!no };
  });
  return { id: `fit:${id}`, title: `Fitted to ${p.name}?`, blocks: [words(d ? `${d.name} would do it. It takes a clean table, medicine and a week in bed.` : "There's nobody here who'd dare."), { is: "choices", items: d ? items : items.map((x) => ({ ...x, off: true })) }] };
}
const words2 = (o: number) => (o > 0.85 ? "go well, near enough certainly" : o > 0.65 ? "probably go well" : o > 0.45 ? "go well or it wouldn't" : `go badly, ${likely(1 - o)}`);

/** Everybody, all at once. */
export function everyonePage(w: World): Sheet {
  const l = ours(w).slice().sort((a, b) => (a.id === w.leader ? -1 : b.id === w.leader ? 1 : ageOf(w, b) - ageOf(w, a))), here = l.filter((p) => !p.out && !p.away), gone = l.filter((p) => p.out || p.away), n = w.home.settlers, t = w.home.tally;
  const blocks: Block[] = [{ is: "faces", faces: here.map((p) => face(w, p.id)) }];
  if (gone.length) blocks.push(head("Not here"), { is: "faces", faces: gone.map((p) => face(w, p.id, { says: p.away?.why === "held" ? "held" : p.away ? "away" : "out", bad: p.away?.why === "held" })) });
  if (n) blocks.push(words(`And ${inWords(n)} more who've come in since. They mend, they carry, they mind the little ones. ${n >= 4 ? "Sooner or later one of them turns out to be somebody." : ""}`));
  const kept = w.home.taken.filter((x) => x.post && x.crew > 0);
  if (kept.length) blocks.push(words(`${cap(listed(kept.map((x) => `${inWords(x.crew)} at ${tie(PLACE[x.id].called, `open:building:${x.id}`)}`)))}, and they look after themselves.`));
  const counts = [t.came ? `${inWords(t.came)} came in` : "", t.born ? `${inWords(t.born)} born here` : "", t.left ? `${inWords(t.left)} left` : "", t.buried ? `${inWords(t.buried)} buried` : ""].filter(Boolean);
  if (counts.length) blocks.push({ is: "string" }, words(`Since the first day: ${listed(counts)}.`, { soft: true }));
  return { id: "people", title: "Everyone", blocks };
}
export { athome, canGo, bond };
