// What the screen says while you're walking with a group: who's in it and what each of them does, what whoever's
// speaking has seen, and what'll come of each way of going on.
import type { Foot } from "../game/foot";
import type { Game } from "../game/types";
import { near } from "../street/plan";
import { PACES, type Pace } from "../street/rules";
import { jobOf, type Said } from "../street/words";
import type { Choice, Face, Note, Words } from "./blocks";
import type { View } from "./view";
import { nameTo } from "../world/trips";
import { GOODS } from "../world/types";
import { amounts, cap, likely } from "../world/words";
import { clock } from "./home";

const WORD: Record<Pace, string> = { creep: "Creep", walk: "Walk", run: "Run" };
const said = (g: Game, s: Said): Note => ({ who: s.who, where: s.who ? (g.w.people[s.who]?.name ?? "") : "", words: `${s.says}${s.and ? ` ${s.and}` : ""}` });

/** What they've got with them, while it's short enough to say. */
const bags = (p: Foot["party"]) => {
  const some = GOODS.filter((k) => p.got[k] >= 1);
  return !some.length ? "" : some.length > 2 ? ", bags full" : ` with ${amounts(p.got)}`;
};
export function walkView(g: Game, f: Foot, v: View): View {
  const { w } = g, p = f.party, going = f.going || g.ui.run != null, bound = nameTo(w, p.to), out = p.state !== "back";
  const line: Words = f.mode === "there"
    ? `They're ${p.to.kind === "camp" ? `with ${bound}` : p.to.kind === "place" ? `at ${bound}` : "having a look round"}${p.state === "there" && p.since + p.stay > w.t ? ` till about ${clock(p.since + p.stay)}` : ""}.`
    : f.chased ? (near(f.street).filter((d) => d.mood === "after").length === 1 ? "*It's after us.*" : "*They're after us.*") : out ? `For ${p.to.kind === "spot" ? (bound === "out there" ? "somewhere out there" : bound) : bound}. Back by ${clock(p.due)}.` : `${p.late ? "Late home" : "Heading home"}${bags(p)}.`;
  const faces: Face[] = f.street.people.map((q, i): Face => {
    const s = w.people[q.who];
    return { who: q.who, name: s.name, says: s.hurt > 42 ? "hurt" : q.it ? "carries" : jobOf(i, f.street.people.length).replace("goes alone", "alone"), bad: s.hurt > 42, act: `open:person:${q.who}` };
  });
  const tags: Choice[] = f.tags ? PACES.map((pace): Choice => {
    const t = f.tags!.find((q) => q.pace === pace)!;
    return { icon: pace, word: WORD[pace], says: t.says, act: `foot:${pace}`, bad: t.bad, best: f.best === pace };
  }) : [];
  // what could be done about whoever's in the way, when none of those is any good
  if (f.trick?.is === "round") tags.push({ icon: "round", word: "Go round", says: f.trick.by ? `by ${f.trick.by}` : "another way", act: "foot:round", best: true });
  else if (f.trick && f.trick.is !== "throw") {
    const by = f.striker(f.trick.id);
    if (by) tags.push({ icon: f.trick.is === "call" ? "talk" : "blade", word: f.trick.is === "put" ? "Put it down" : f.trick.is === "call" ? "Call it over" : "Let it come", says: `${w.people[by.who].name}. ${cap(likely(by.odds))}`, act: `foot:${f.trick.is}`, best: by.odds >= 0.6 });
  } else if (f.trick) tags.push({ icon: "throw", word: "Throw something", says: f.trick.ids.length === 1 ? "it'll go and look" : "they'll go and look", act: "foot:throw", best: true });
  const extra: Choice[] = f.mode === "still" && !f.chased ? [{ icon: "wait", word: "Wait here", says: "stay low", act: "foot:wait" }, ...(out ? [{ icon: "home", word: "Leave them to it", says: "go up, and look on", act: "above" }] : [])] : [];
  return {
    ...v, mode: "walk", line, faces, tiles: null, facts: [], sheet: v.sheet, shut: v.shut, tags: tags.length ? tags : f.mode === "still" ? extra : [],
    note: f.said ? said(g, f.said) : f.mode === "there" || f.going ? v.note : null,
    big: f.mode === "there" ? (g.ui.run ? { what: "stop", word: "Hold on", act: "stop" } : { what: "sun", word: "Wait", act: "foot:stay" })
      : f.going ? { what: "stop", word: f.mode === "waiting" ? "Enough" : "Stop", act: "foot:stop" }
      : f.mode === "choosing" && !f.chased ? { what: "wait", word: "Wait", act: "foot:wait" }
      : { what: "sun", word: out ? "Go on" : "Home", act: "foot:on", off: f.mode === "choosing" },
    small: f.mode === "there" ? { icon: "home", word: "Leave them", act: "above" } : out ? { icon: "home", word: "Go home", act: "foot:home" } : { icon: "home", word: "Leave them", act: "above" },
    running: going,
  };
}
