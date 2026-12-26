// What's still in the dead (bible 7.5), and what's bolted on to them. Having a proper look at it before it goes in
// anybody (6.1). And what's been learned the hard way about each model, which is remembered from one game to the next.
import { dayOf, hourOf, weatherOf, isDark } from "./calendar";
import { put } from "./calls";
import { IMPLANTS } from "./content";
import { clamp, dice, inTurn, whole } from "./dice";
import { mood } from "./home";
import { tell } from "./lives";
import { able, against, ageOf, athome, heavy, isChild, learn, makeImplant, stat } from "./people";
import { partyPeople } from "./places";
import { teach, thinks, whoIs } from "./script";
import type { Implant, Party, Person, World } from "./types";
import { capitals, inWords, listed, plural } from "./words";

/** What's fitted to the dead, that anybody'd want. */
export const ON_THEM = ["eyes", "arm", "hand", "legs", "ears", "lungs", "thermo", "grip", "link"];
/** What the ones that aren't like the rest have in them, how good it is, and how often it can be got out in one piece. */
const IN_ONE: Record<string, [string, [number, number, number, number], number]> = {
  quick: ["legs", [4, 3, 1, 0], 0.2], big: ["arm", [4, 3, 1, 0], 0.2], ear: ["ears", [3, 3, 1, 0], 0.25],
  slow: ["thermo", [6, 2, 1, 0], 0.25], walks: ["cooling", [3, 5, 2, 0], 0.55], hunts: ["cooling", [0, 0, 2, 4], 0.7],
};
/** One's been put down on the street: what comes home out of it, if anything does. You can see beforehand what it'll be. */
export function offOne(w: World, kind = ""): Implant | null {
  const r = dice(w), one = IN_ONE[kind];
  if (kind === "burns") return null; // there's nothing left of it
  if (one) return r.chance(one[2]) ? makeImplant(r, one[0], r.weighted([0, 1, 2, 3] as const, one[1]), "taken") : null;
  return r.chance(0.035) ? makeImplant(r, r.pick(isDark(w.t) ? ON_THEM : [...ON_THEM, "cooling"]), r.weighted([0, 1, 2] as const, [6, 3, 0.6]), "taken") : null;
}
/** What happens to the ones at the foot of the wall, once somebody's brought it up. */
export const NEEDLE = { all: 1, metal: 2, bury: 3, leave: 4 } as const;

const grown = (w: World) => athome(w).filter((p) => !isChild(w, p) && ageOf(w, p) >= 14 && p.sick < 50 && p.hurt < 70 && !heavy(w, p));
const tinker = (w: World, p: Person) => able(w, p, "hands", "machines");
const bestAt = (w: World) => grown(w).sort((a, b) => tinker(w, b) - tinker(w, a))[0];
/** What people who pray for them think of it, once word gets round. */
function heard(w: World, why: string, worth: number) {
  const c = w.camps.chapel;
  if (!c || c.gone || c.met < 2 || w.t - (w.last.heardof ?? -9999) < 24 * 24) return;
  w.last.heardof = w.t;
  thinks(c, why, worth);
}

/** The morning after. What somebody says came of the ones that were put down at the wall. */
export function pickings(w: World, killed: number): string {
  const how = w.flags.needle ?? 0, r = dice(w);
  if (killed < 1) return "";
  if (!how) {
    if (w.home.tally.killed >= 16 && killed >= 4 && dayOf(w.t) >= 5 && !w.calls.length) put(w, "needle");
    return "";
  }
  if (how === NEEDLE.leave) {
    if (killed >= 10 && weatherOf(w, dayOf(w.t)).heat > 18) mood(w, "The smell", -2, 0.7);
    return "";
  }
  if (how === NEEDLE.bury) {
    if (killed < 5) return "";
    for (const p of grown(w).sort((a, b) => a.tired - b.tired).slice(0, 2)) p.tired = clamp(p.tired + 7);
    mood(w, "We bury them", 1.5, 0.5);
    heard(w, "You bury them", 6);
    return "";
  }
  const p = bestAt(w);
  if (!p) return "";
  const knack = 0.6 + tinker(w, p) * 0.05, got: string[] = [];
  // it's never much. What doesn't come to a whole one is there again tomorrow
  const some = (k: "charge" | "parts", much: number) => {
    const n = (w.flags[`left:${k}`] ?? 0) + much, all = Math.floor(n);
    w.flags[`left:${k}`] = n - all;
    if (!all) return;
    w.home.stores[k] += all;
    got.push(`${inWords(all)} ${k === "parts" ? plural(all, "part") : "charge"}`);
  };
  if (how === NEEDLE.all) {
    some("charge", Math.min(4, killed * 0.05 * knack));
    against(p, { kind: -0.6 }, 1.6);
    mood(w, "What we do in the mornings", -1.6, 0.5);
    heard(w, "You put wires in the dead", -7);
  }
  some("parts", Math.min(3, killed * 0.028 * knack));
  for (let n = whole(r, killed / 130); n > 0; n--) {
    const i = makeImplant(r, r.pick(ON_THEM), r.weighted([0, 1, 2], [6, 3, 0.6]) as 0 | 1 | 2, "taken");
    w.home.implants.push(i);
    got.push(IMPLANTS[i.kind].name);
  }
  learn(p, "machines", 0.04);
  return got.length ? capitals(inTurn(w, "pickings", OUT_OF_THEM).replace("{a}", p.name).replace("{got}", listed(got))) : "";
}
const OUT_OF_THEM = ["{a} had {got} out of them before anybody was up.", "Out of the ones by the wall: {got}.", "{a} was out there with the pliers at first light. {got}.", "They'd {got} in them, between them."];

// ------------------------------------------------------------------------------------------ having a look at it
/** How good somebody is at telling what a bit of metal really is. */
export const eyeFor = (w: World, p: Person) => tinker(w, p) + (stat(w, p, "wits") - 5) * 0.4;
/** Whoever would make most sense of it. */
export const looker = (w: World): Person | undefined => grown(w).sort((a, b) => eyeFor(w, b) - eyeFor(w, a))[0];
/** Anybody handy can tell whether it cools. It takes somebody good to say whether it's only doing what it ought to. */
const COOLS = 4.6, SURE = 7.2;
/** In bits on the kitchen table, and back together by supper. What they say about it. */
export function lookAt(w: World, i: Implant, p: Person): string {
  const eye = eyeFor(w, p), what = IMPLANTS[i.kind];
  i.looked = true;
  i.sure = eye >= SURE;
  if (eye >= COOLS && (what.lies || what.cools)) i.told = true;
  p.tired = clamp(p.tired + 4);
  learn(p, "machines", 0.14);
  if (i.told && what.lies) return "It doesn't cool anything. There's nothing in it that could. It just tells you that you're fine.";
  if (i.sure && i.odd) return "It works. There's a bit in it that isn't in any of the drawings, and I can't make it stop. I'd not put that in anybody I liked.";
  if (i.told) return i.sure ? "That's the real thing. It gets cold in your hand, and that's all it does." : "It's real, that one. It gets cold in your hand. I can't tell you more than that.";
  return i.sure ? inTurn(w, "sound", SOUND) : inTurn(w, "noidea", NO_IDEA);
}
const SOUND = ["Every bit of it's there for a reason. I'd have it in me.", "Nothing in it that shouldn't be. I looked.", "It's only what it says it is. You'd be surprised how rare that is.", "It's sound, that. Whoever put it together went home on time."];
const NO_IDEA = ["I've had it in bits and I've put it back. It looks all right to me. I wouldn't know if it wasn't.", "It went back together, and there was nothing left over. That's as much as I can tell you.", "It does what it does. Past that, you'd want somebody cleverer.", "It hums, a bit. I don't know if it's meant to."];
/** Whoever's sitting up with the papers has a go at the metal too, one bit a day. */
export function looksOver(w: World) {
  const i = w.home.implants.find((x) => !x.looked), p = i && grown(w).find((x) => x.job === "study");
  if (!i || !p) return;
  const says = lookAt(w, i, p);
  tell(w, "found", `${p.name}, about ${IMPLANTS[i.kind].name}: "${says}"`, p.id);
}

// ------------------------------------------------------------------------------------------ learning it the hard way
/** One model is as good or bad as the next one off the same line. */
export const model = (i: Pick<Implant, "kind" | "grade">) => `${i.kind}-${i.grade}`;
const WENT = ["", "somebody fell down in the heat", "somebody got up in the night, and didn't know about it", "somebody lay awake listening to it"] as const;
export type Went = 1 | 2 | 3;
/** What happened gets remembered. Never why: nobody knows why. */
export const blame = (w: World, i: Pick<Implant, "kind" | "grade">, what: Went) => void (w.flags[`bad:${model(i)}`] ??= what);
/** What anybody remembers about a model like this one, in this game or some other. */
export function lastOne(w: World, i: Pick<Implant, "kind" | "grade">): string {
  const here = w.flags[`bad:${model(i)}`], before = w.flags[`knew:${model(i)}`];
  return here ? `We had one of these before, and ${WENT[here]}.` : before ? `You've seen one of these before. ${WENT[before][0].toUpperCase()}${WENT[before].slice(1)}.` : "";
}
/** What's worth carrying from one game to the next, and handing it to a new one. */
export const lessons = (w: World): Record<string, number> => Object.fromEntries(Object.entries(w.flags).filter(([k, v]) => k.startsWith("bad:") && v).map(([k, v]) => [k.slice(4), v]));
export function remember(w: World, known: Record<string, number>) {
  for (const [k, v] of Object.entries(known)) if (WENT[v]) w.flags[`knew:${k}`] = v;
}

// ------------------------------------------------------------------------------------------ the heat
/** How likely an hour's walking in this is to put somebody on the ground. */
export function heatRisk(w: World, p: Person, how: Party["how"]): number {
  const heat = weatherOf(w, dayOf(w.t)).heat, hour = hourOf(w.t);
  if (heat < 29 || hour < 11 || hour >= 17 || p.implants.some((i) => IMPLANTS[i.kind].cools)) return 0;
  // with one of the cheap ones they don't feel it coming, so they don't slow down
  return (heat - 28) * 0.0038 * clamp(1.55 - stat(w, p, "toughness") * 0.1, 0.4, 1.4) * (p.implants.some((i) => IMPLANTS[i.kind].lies) ? 3.6 : 1) * (how === "for everything" ? 1.4 : 1);
}
/** Out in the worst of the day. One of them may go down, and then somebody asks. */
export function inTheHeat(w: World, g: Party, h: number) {
  if (w.t - (w.last.down ?? -999) < 30) return;
  const people = partyPeople(w, g), r = dice(w), b = people.find((p) => r.chance(heatRisk(w, p, g.how) * h));
  if (!b) return;
  w.last.down = w.t;
  const fine = b.implants.find((i) => IMPLANTS[i.kind].lies), a = people.find((p) => p !== b);
  if (fine) blame(w, fine, 1);
  if (a && g.trouble === "call" && put(w, fine ? "down_fine" : "down", { party: g.id, who: { a: a.id, b: b.id }, where: `{a}, ${g.state === "back" ? "on the way home" : g.state === "there" ? "round there" : "on the road"}` })) return;
  // nobody to ask, or told not to: they sit it out against a wall
  b.sick = clamp(b.sick + 24);
  g.since += 1.5;
  g.due += 1.5;
  if (!a) tell(w, "life", `${b.name} sat down in the road for a bit. It was a long bit.`, b.id);
}

teach({
  /** What was fitted to them went wrong like this, so it's remembered about that model. */
  blame: (w, c, [who, what]) => whoIs(w, c, who)?.implants.filter((i) => i.odd).forEach((i) => blame(w, i, Number(what) as Went)),
});
