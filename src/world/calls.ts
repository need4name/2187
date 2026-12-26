// Somebody needs you. Everything that can be put to you, from a door on the High Street to an offer of peace, is an
// entry in content/world/events: who's in it, what they say, and what you could answer. This file finds the people
// for the parts, fills in the words, and does what you decided.
import camps from "../content/world/events/camps.json";
import forced from "../content/world/events/forced.json";
import home from "../content/world/events/home.json";
import lives from "../content/world/events/lives.json";
import story from "../content/world/events/story.json";
import street from "../content/world/events/street.json";
import { dayOf } from "./calendar";
import { clamp, dice, inTurn, newId } from "./dice";
import { abed, ageOf, athome, canGo, everyone, firstPerson, isChild, makePerson, skill, stat } from "./people";
import { fillIn, holds, read, run } from "./script";
import { unshut } from "./shut";
import { bondKey } from "./ties";
import { GOODS, type Call, type Good, type Person, type Tag, type World } from "./types";

export interface Written {
  when?: string;
  again?: number; // days before it can come round again; never, if it isn't there
  odds?: number;
  who?: Record<string, string>;
  camp?: string; // a camp's id, or a temper, or "any"
  where?: string;
  says: string[];
  /** what's said when there's only one of them */
  one?: string[];
  tags?: (Omit<Tag, "do" | "best"> & { do: string; if?: string; best?: boolean | string })[]; // `best`: what most people would do, always or only when something's so
  until?: number; // hours
  then?: string;
  now?: string; // what happens at once, whatever you say
}
const tidy = (o: object) => (typeof (o as { shut?: unknown }).shut === "string" ? unshut((o as { shut: string }).shut) : Object.fromEntries(Object.entries(o).filter(([k]) => k !== "about"))) as Record<string, Written>;
export const DECKS = { street: tidy(street), home: tidy(home), camps: tidy(camps), lives: tidy(lives), story: tidy(story), forced: tidy(forced) };
export type Deck = keyof typeof DECKS;
export const EVENTS: Record<string, Written> = Object.assign({}, ...Object.values(DECKS));

/** Find somebody for a part: "watch", "past:grower", "most brave", "friend a", "child", "new 30", "leader", "seconds". */
export function cast(w: World, spec: string, so: Record<string, string>, camp: string | null, party?: string): string | null {
  const r = dice(w), [what, of = ""] = spec.split(/[ :](.*)/), used = new Set(Object.values(so));
  const from = (party ? (w.parties.find((g) => g.id === party)?.people ?? []).map((id) => w.people[id]).filter((p) => p?.camp === "home") : athome(w)).filter((p) => p && !p.dead && !used.has(p.id));
  // anybody grown up, and out of bed if there's anybody out of bed
  const old = from.filter((p) => !isChild(w, p)), up = old.filter((p) => !abed(p)), grown = what === "worst" || !up.length ? old : up, some = (l: Person[]) => (l.length ? r.pick(l).id : null), by = (l: Person[], f: (p: Person) => number) => (l.length ? l.reduce((a, b) => (f(b) > f(a) ? b : a)).id : null);
  const tied = (min: number, ties?: string[]) => grown.filter((p) => {
    const b = w.bonds[bondKey(p.id, so[of] ?? of)];
    return b && (ties ? ties.includes(b.tie) : min > 0 ? b.like >= min : b.like <= min);
  });
  switch (what) {
    case "any": return some(grown);
    case "leader": return grown.some((p) => p.id === w.leader) ? w.leader : by(grown, (p) => stat(w, p, "nerve") + stat(w, p, "charm"));
    case "other": return some(grown.filter((p) => p.id !== w.leader));
    case "lead": return from[0]?.id ?? null;
    case "watch": return some(grown.filter((p) => p.job === "watch")) ?? by(grown.filter((p) => p.id !== w.leader), (p) => stat(w, p, "senses"));
    case "past": return some(grown.filter((p) => p.past === of));
    case "job": return some(grown.filter((p) => p.job === of));
    case "most": return by(grown.filter((p) => p.id !== w.leader), (p) => (of in p.nature ? p.nature[of as "kind"] : of in p.stats ? stat(w, p, of as "wits") : skill(w, p, of as "medicine")) + r.next() * 0.6);
    case "least": return by(grown.filter((p) => p.id !== w.leader), (p) => -(of in p.nature ? p.nature[of as "kind"] : of in p.stats ? stat(w, p, of as "wits") : skill(w, p, of as "medicine")) + r.next() * 0.6);
    case "worst": return by(grown.filter((p) => p.id !== w.leader), (p) => (of === "strain" ? p.strain : of === "hurt" ? p.hurt : of === "sick" ? p.sick : p.tired));
    case "old": return some(grown.filter((p) => ageOf(w, p) > (Number(of) || 58)));
    case "young": return some(from.filter((p) => ageOf(w, p) >= 12 && ageOf(w, p) < (Number(of) || 20)));
    case "child": return some(from.filter((p) => isChild(w, p) && ageOf(w, p) >= 4));
    case "friend": return some(tied(35));
    case "love": return some(tied(0, ["together"]));
    case "rival": return some(tied(-25));
    case "metal": return some(grown.filter((p) => p.implants.length));
    case "odd": return some(grown.filter((p) => p.implants.some((i) => i.odd)));
    case "plain": return some(grown.filter((p) => !p.chip && !p.implants.length));
    case "chipped": return some(grown.filter((p) => p.chip || p.id === w.leader && w.chipped));
    case "goes": return some(grown.filter((p) => canGo(w, p) && p.id !== w.leader));
    case "new": {
      const [age, past, how] = of.split(" "), p = makePerson(w, { camp: "", age: age ? Number(age) + r.int(-3, 3) : undefined, past: past || undefined, sex: how === "expecting" ? "F" : how === "boy" ? "M" : undefined });
      if (how === "expecting") p.baby = { with: "", due: w.t + 24 * r.int(18, 45) };
      return p.id;
    }
    case "baby": return some(from.filter((p) => ageOf(w, p) < (Number(of) || 1)));
    case "parent": return some(grown.filter((p) => w.people[so[of]]?.parents?.includes(p.id))) ?? by(grown, (p) => p.nature.kind);
    case "first": {
      // somebody made by hand, who hasn't turned up yet
      if (w.people[of]) return null;
      firstPerson(w, of).camp = "";
      return of;
    }
    case "walker": {
      // one of yours who died out there, and isn't lying down
      const l = Object.keys(w.flags).filter((k) => k.startsWith("walks:") && w.t - w.flags[k] > 48).map((k) => k.slice(6)).filter((id) => w.people[id]?.dead);
      return l.length ? r.pick(l) : null;
    }
    case "speaks": return camp ? (w.camps[camp]?.leader ?? null) : null;
    case "second": return camp ? (r.pick(w.camps[camp].seconds.filter((id) => w.people[id] && !w.people[id].dead).concat(w.camps[camp].leader)) ?? null) : null;
    case "rivalcamp": {
      const l = Object.values(w.camps).filter((c) => c.id !== camp && !c.gone && c.met === 2 && (w.camps[camp ?? ""]?.towards[c.id] ?? 0) < 0);
      return l.length ? r.pick(l).id : null;
    }
    default: {
      if (w.people[what] && !w.people[what].dead && w.people[what].camp === "home") return what;
      // one of the other camps' people, by name
      return everyone(w).find((p) => p.name === what && p.camp && p.camp !== "home")?.id ?? null;
    }
  }
}

/** Which camp a written event could be about, today. */
export function campFor(w: World, want: string | undefined): string | null | undefined {
  if (!want) return null;
  const l = Object.values(w.camps).filter((c) => !c.gone && (c.id === want || c.temper === want || (want === "any" && c.met === 2) || (want === "unmet" && c.met < 2)));
  return l.length ? dice(w).pick(l).id : undefined;
}

/** You can't give what you haven't got: whether an answer spends no more than there is. */
export const canSpare = (w: World, script: string) => read(script).every((s) => !GOODS.includes(s.verb as Good) || Math.round(w.home.stores[s.verb as Good]) >= -Number(s.args[0]));

/** A part nobody was found for. */
const GAP = /\{\w+\}/;
/** Put something written to you, now. `given` fills parts that are already settled: who's leading, how many there are. */
export function put(w: World, id: string, given: { who?: Record<string, string>; camp?: string | null; party?: string; where?: string; tags?: Tag[] } = {}): Call | null {
  const e = EVENTS[id];
  if (!e) throw new Error(`nothing written called "${id}"`);
  const camp = given.camp !== undefined ? given.camp : campFor(w, e.camp);
  if (camp === undefined) return null;
  const who: Record<string, string> = { ...given.who };
  if (given.party) who.party = given.party;
  for (const [part, spec] of Object.entries(e.who ?? {})) {
    if (who[part]) continue;
    const p = cast(w, spec.replace(/\?$/, ""), who, camp, given.party && !spec.startsWith("new") && !spec.startsWith("first") && !spec.startsWith("speaks") && !spec.startsWith("second") ? given.party : undefined);
    if (p) who[part] = p;
    else if (!spec.endsWith("?")) return null;
  }
  // whoever the card names first is the one who's talking, so it's their face on it
  const at = given.where ?? e.where ?? (who.a ? "{a}" : camp ? "{camp}" : ""), speaks = who[/^\{(\w+)\}/.exec(at)?.[1] ?? "a"];
  const c: Call = { id: newId(w, "c"), what: id, at: w.t, from: w.people[speaks] ? speaks : (who.a ?? null), camp, where: "", says: "", tags: [], who, until: e.until ? w.t + e.until : null, then: e.then ?? "" };
  if (e.when?.includes("them") && camp && !holds(w, e.when.replace(/them/g, camp))) return null;
  c.where = fillIn(w, c, at);
  if (GAP.test(c.where)) return null; // whoever would have said it isn't here
  c.says = fillIn(w, c, e.one && who.n === "1" ? inTurn(w, `${id}:one`, e.one) : inTurn(w, id, e.says));
  w.last[id] = w.t;
  if (e.now) run(w, c, read(e.now));
  const so = (x: string) => holds(w, x.replace(/them/g, camp ?? "nobody").replace(/\{(\w+)\}/g, (_, k: string) => who[k] ?? "0"));
  c.tags = (e.tags ?? []).filter((t) => !t.if || so(t.if)).map((t) => ({ icon: t.icon, word: fillIn(w, c, t.word), says: fillIn(w, c, t.says), do: t.do, ...(t.bad ? { bad: true } : {}), ...((typeof t.best === "string" ? so(t.best) : t.best) ? { best: true } : {}) }));
  // nothing's offered that's about somebody who isn't here
  c.tags = c.tags.filter((t) => !GAP.test(t.word) && !GAP.test(t.says));
  // nor what there's nothing to do it with, as long as that leaves something to say
  if (!given.tags && c.tags.some((t) => canSpare(w, t.do))) c.tags = c.tags.filter((t) => canSpare(w, t.do));
  // only ever one of them in gold
  c.tags.filter((t) => t.best).slice(1).forEach((t) => delete t.best);
  if (given.tags) c.tags = given.tags;
  if (c.tags.length) {
    w.calls.push(c);
    w.passing = null; // whatever was said before it is old news by the time it's settled
  }
  else w.news.push({ at: w.t, kind: "home", says: c.says, who: c.from });
  return c;
}

/** What you decided. Minus one is letting it settle itself. */
export function answer(w: World, id: string, i: number): Call | null {
  const k = w.calls.findIndex((c) => c.id === id);
  if (k < 0) return null;
  const c = w.calls[k];
  if (i >= c.tags.length) return null;
  w.calls.splice(k, 1);
  w.flags.answered = (w.flags.answered ?? 0) + 1;
  run(w, c, read(i < 0 ? c.then : c.tags[i].do));
  return c;
}

/** Draw something from a deck that could happen now, if there's anything. */
export function draw(w: World, deck: Deck, given: { party?: string; camp?: string } = {}): Call | null {
  const r = dice(w), day = dayOf(w.t), can: string[] = [], odds: number[] = [];
  for (const [id, e] of Object.entries(DECKS[deck])) {
    const last = w.last[id];
    if (last != null && (!e.again || w.t - last < e.again * 24)) continue;
    if (e.odds === 0) continue; // only ever put to you by a rule
    if (e.when && !e.when.includes("them") && !holds(w, e.when)) continue;
    if (given.camp && e.camp && e.camp !== given.camp && e.camp !== w.camps[given.camp].temper && e.camp !== "any") continue;
    can.push(id);
    odds.push((e.odds ?? 1) * (last == null ? 1.6 : clamp((day - last / 24) / 60, 0.2, 1)));
  }
  for (let goes = 0; goes < 6 && can.length; goes++) {
    const id = r.weighted(can, odds), k = can.indexOf(id), c = put(w, id, given);
    if (c) return c;
    can.splice(k, 1);
    odds.splice(k, 1);
  }
  return null;
}
