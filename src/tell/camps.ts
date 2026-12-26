// The other camps: who they are, what they think of us and why, what we've found out, and the table between us.
import { dateOf, dayOf } from "../world/calendar";
import { likeOf, opinion, spare, standing, tellable, theyAre, weighTable, whatWeKnow, KEY_WORTH, TELLS } from "../world/camps";
import { GROUNDS, OUTSIDE } from "../world/content";
import { BANDED } from "../world/grudges";
import { weigh } from "../world/home";
import { keysOf, wouldSellKey } from "../world/keys";
import { heldBy } from "../world/held";
import { ageOf, ours } from "../world/people";
import { GOODS, type Camp, type Good, type Key, type Pact, type Table, type World } from "../world/types";
import { CALLED, cap, inWords, listed, roughly } from "../world/words";
import { head, tie, words, type Block, type Choice, type Pile, type Sheet } from "./blocks";

export const PACTS: Record<Pact["kind"], string> = { peace: "Nobody comes over anybody's wall.", trade: "Their cart comes every week.", defence: "They'd come if we called. So would we.", together: "In it together." };
/** Which way something is, from here. */
export function wayOf(w: World, at: readonly number[]): string {
  const dx = at[0] - w.home.middle[0], dy = at[1] - w.home.middle[1], a = (Math.atan2(dy, dx) * 180) / Math.PI;
  return ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"][Math.round(((a + 360) % 360) / 45) % 8];
}
export const farSays = (far: number) => (far < 900 ? "ten minutes' walk" : far < 1500 ? "a quarter of an hour" : far < 2600 ? "half an hour's walk" : "the best part of an hour");

export function campsPage(w: World): Sheet {
  const l = Object.values(w.camps).filter((c) => c.met).sort((a, b) => Number(!!a.gone) - Number(!!b.gone) || likeOf(w, b.id) - likeOf(w, a.id)), blocks: Block[] = [];
  const more = Object.values(w.camps).some((c) => !c.met && !c.gone), looking = w.parties.some((p) => p.why === "look");
  const look: Choice = { icon: "eye", word: "Go and look round", says: looking ? "somebody's out looking" : "the end of town we've not seen", act: "go:look", off: looking };
  if (!l.length) blocks.push(words("There's smoke, some mornings, and nobody we can put to it. There must be somebody."), { is: "choices", items: [{ ...look, best: true }, ...(w.radio ? [] : [{ icon: "tools", word: "Make a radio", says: "somebody might answer", act: "open:works" }])] });
  else blocks.push({ is: "goods", rows: l.map((c) => ({ good: c.gone ? "wait" : c.temper === "machines" ? "charge" : "person", name: cap(c.name), much: c.gone ? "gone" : c.met === 2 ? standing(w, c.id) : "not met", says: c.gone ? "" : `${wayOf(w, GROUNDS[c.id].middle)}, ${farSays(OUTSIDE[c.id].far)}`, act: `open:camp:${c.id}`, bad: c.war != null })) });
  if (l.length && more) blocks.push({ is: "choices", items: [look] });
  if (w.coalition) blocks.push({ is: "string" }, words(`**${cap(w.coalition.name)}.** Since ${dateOf(dayOf(w.coalition.since)).says}. ${tie("Who's in it, and what's agreed", "open:together")}`));
  const feuds = l.flatMap((a) => Object.keys(a.feud).filter((b) => a.id < b && w.camps[b].met).map((b) => `${cap(a.name)} and ${w.camps[b].name} are shooting at each other.`));
  for (const f of feuds.slice(0, 3)) blocks.push(words(f, { soft: true }));
  if (l.filter((c) => c.met === 2 && !c.gone).length > 1) blocks.push(words(`${tie("How they all get on", "open:between")}`));
  if (w.radio) blocks.push(words(`${tie("Further off, on the radio", "open:far")}`));
  const known = [w.name.word > 14 ? "We keep our word" : w.name.word < -8 ? "Our word's worth nothing" : "", w.name.hard > 22 ? "we can handle ourselves" : "", w.name.kind > 18 ? "nobody's turned away" : w.name.kind < -8 ? "we turn people away" : "", w.name.quiet > 18 ? "nobody hears us coming" : ""].filter(Boolean);
  if (known.length) blocks.push(words(`What they say about us: ${listed(known.map((x) => x.charAt(0).toLowerCase() + x.slice(1)))}.`, { soft: true }));
  return { id: "camps", title: "Neighbours", under: w.radio ? "The radio works. Anyone with one can hear us." : "Without a radio, somebody has to walk.", blocks };
}

export function campPage(w: World, id: string): Sheet | null {
  const c = w.camps[id];
  if (!c || !c.met) return null;
  const lead = w.people[c.leader], g = GROUNDS[id], blocks: Block[] = [], away = ours(w).filter((p) => p.away?.camp === id && p.away.why !== "held"), held = heldBy(w, id);
  if (c.gone) return { id: `camp:${id}`, title: cap(c.name), under: `Gone, since ${dateOf(dayOf(c.gone.at)).says}.`, blocks: [words("The wall's still there. Nobody's on it."), { is: "choices", items: [{ icon: "walk", word: "Go and see", says: "what's left", act: `go:camp:${id}:anything`, best: true }] }] };
  if (c.met === 1) return {
    id: `camp:${id}`, title: "Somebody's there", under: `${cap(wayOf(w, g.middle))}, ${farSays(OUTSIDE[id].far)}.`,
    blocks: [words(g.smoke), { is: "choices", items: [{ icon: "talk", word: "Go and say hello", says: "in daylight, hands empty", act: `go:camp:${id}:talk`, best: true }, { icon: "eye", word: "Watch them", says: "from a long way off", act: `go:camp:${id}:look` }] }],
  };
  const op = opinion(w, id), seen = c.last.looked != null || c.last.talk != null;
  blocks.push({ is: "portrait", who: c.leader, words: `${lead?.name ?? "Nobody"} speaks for them.${seen ? ` ${cap(roughly(c.people))} people.` : ""}`, soft: theyAre(w, id) });
  blocks.push({ is: "reasons", rows: op.why.slice(0, 7) });
  if (c.pacts.length) blocks.push(head("Promised"), ...c.pacts.map((p) => words(PACTS[p.kind])));
  if (c.owes >= 1) blocks.push(words("They owe us one."));
  else if (c.owes <= -1) blocks.push(words("We owe them one."));
  if (held.length) blocks.push(words(`*They've got ${listed(held.map((p) => tie(p.name, `open:person:${p.id}`)))}.*`));
  for (const p of away) blocks.push(words(`${tie(p.name, `open:person:${p.id}`)} lives with them, for now.`));
  const wants = goods(g.wants), has = goods(g.has);
  if (c.temper === "machines") blocks.push(words("They never ask for food, or water. They ask for parts, and anything with writing on it."));
  else if (wants || has) blocks.push(words(`${wants ? `Short of ${wants}. ` : ""}${has ? `Plenty of ${has}.` : ""}`));
  const know = [...whatWeKnow(w, id), ...(seen ? [keptKey(w, c)] : [])].filter(Boolean);
  if (know.length) blocks.push(head("What we know"), ...know.map((x) => words(x)));
  const items: Choice[] = [
    { icon: "talk", word: "Go and talk", says: farSays(OUTSIDE[id].far), act: `go:camp:${id}:talk`, best: c.war == null },
    { icon: "trade", word: "Take a cart over", says: c.war != null ? "they'd shoot" : "and see what they'll give", act: `go:camp:${id}:trade`, off: c.war != null },
  ];
  if (w.radio) items.push({ icon: "radio", word: "Call them up", says: c.last.radio != null && w.t - c.last.radio < 20 ? "you've only just been on" : "it isn't the same as a face", act: `talk:${id}`, off: c.last.radio != null && w.t - c.last.radio < 20 });
  if (held.length) {
    const asked = w.last[`held:${held[0].id}`], just = asked != null && w.t - asked < 10;
    items.unshift({ icon: "person", word: `What do they want for ${held[0].name}?`, says: just ? "you've only just asked" : "it won't be nothing", act: `held:${held[0].id}`, off: just, best: !just });
    if (!just) for (const q of items.slice(1)) delete q.best;
  }
  items.push({ icon: "hood", word: "Walk in and listen", says: "and not say who you are", act: `go:camp:${id}:listen` });
  items.push({ icon: "eye", word: "Watch them", says: "from a long way off", act: `go:camp:${id}:look` }, { icon: "blade", word: "Take what they've got", says: "there's no taking it back", act: `go:camp:${id}:raid`, bad: true });
  blocks.push({ is: "choices", items });
  return { id: `camp:${id}`, title: cap(c.name), under: `${cap(wayOf(w, g.middle))}, ${farSays(OUTSIDE[id].far)}.`, blocks };
}
const goods = (s: Partial<Record<Good, number>>) => listed((Object.keys(s) as Good[]).filter((g) => (s[g] ?? 0) >= 1).sort((a, b) => (s[b] ?? 0) - (s[a] ?? 0)).slice(0, 3).map((g) => CALLED[g]));

/** What's been agreed round the table, in words. */
const RULES: Record<string, string> = { medicine: "One medicine cupboard between us all. Half of what anybody finds goes in it.", cheap: "Medicine's sold cheap, to anybody at the table." };
/** What they all think of each other: anybody'll tell you, over a cup of something (bible 10.4). */
export function betweenPage(w: World): Sheet | null {
  const l = Object.values(w.camps).filter((c) => c.met === 2 && !c.gone).sort((a, b) => likeOf(w, b.id) - likeOf(w, a.id));
  if (l.length < 2) return null;
  const blocks: Block[] = l.map((c) => {
    const said: string[] = [], put = (what: string, who: Camp[]) => void (who.length && said.push(`${what} ${listed(who.map((o) => tie(o.name, `open:camp:${o.id}`)))}`)), left = l.filter((o) => o !== c), take = (is: (o: Camp, to: number, back: number) => boolean) => {
      const got = left.filter((o) => is(o, c.towards[o.id] ?? 0, o.towards[c.id] ?? 0));
      for (const o of got) left.splice(left.indexOf(o), 1);
      return got;
    };
    put("are shooting at", take((o) => c.feud[o.id] != null || o.feud[c.id] != null));
    put("have been having their tea with", take((o) => w.flags[`band:${c.id}`] != null && w.flags[`band:${c.id}`] === w.flags[`band:${o.id}`] && w.t - w.flags[`band:${c.id}`] < BANDED));
    put("would do anything for", take((_, to) => to > 52));
    put("get on with", take((_, to, back) => to > 20 && back >= -8));
    for (const o of take((_, to, back) => to > 20 && back < -8)) said.push(`like ${tie(o.name, `open:camp:${o.id}`)} a good deal more than they're liked back`);
    put("can't stand", take((_, to) => to < -45));
    put("don't care for", take((_, to) => to < -18));
    return { is: "portrait", who: c.leader, words: `${tie(cap(c.name), `open:camp:${c.id}`)} ${said.length ? said.join(". They ") : "keep themselves to themselves"}.`, soft: theyAre(w, c.id).replace("wary.", "wary of us.").replace("friendly.", "friendly with us.").replace("family.", "family to us.") };
  });
  return { id: "between", title: "How they all get on", under: "Anybody'll tell you, over a cup of something.", blocks };
}

export function togetherPage(w: World): Sheet | null {
  const k = w.coalition;
  if (!k) return null;
  const l = Object.values(w.camps).filter((c) => !c.gone && c.pacts.some((p) => p.kind === "together"));
  return {
    id: "together", title: cap(k.name), under: `Since ${dateOf(dayOf(k.since)).says}.`,
    blocks: [words(`Us${l.length ? `, ${listed(l.map((c) => tie(c.name, `open:camp:${c.id}`)))}` : ", and nobody else, now"}.`), ...k.rules.map((r) => words(RULES[r] ?? r)), words(k.seat === "home" ? "We've the last word in it. Not everybody likes that." : `${cap(w.camps[k.seat]?.name ?? "Nobody")} has the last word.`, { soft: true })],
  };
}

// ------------------------------------------------------------------------------------------ the table
const OPENS: Record<Key["opens"], string> = { power: "A key, to something with cables", water: "A key, to something with pipes", sky: "A key, to nobody knows what" };
/** What they do with a key they can't use. */
function keptKey(w: World, c: Camp): string {
  const n = keysOf(c).length, lead = w.people[c.leader]?.name ?? "Somebody";
  if (!n) return "";
  if (c.temper === "machines") return n > 1 ? `There are ${inWords(n)} keys on the wall by the door, all hung the same way round.` : "There's one key on the wall by the door, and a row of empty hooks.";
  return c.temper === "holdouts" ? `${lead} has a key, and no idea what to. It's in the safe, in with the silver.` : `They've got hold of ${n > 1 ? `${inWords(n)} keys` : "a key"}. They don't know what ${n > 1 ? "they open" : "it opens"} either.`;
}
/** What we could put on it: what's in the bags, or in the stores if they've come to us. */
export const ourSide = (w: World, t: Table) => (t.party ? (w.parties.find((g) => g.id === t.party)?.with ?? {}) : w.home.stores);
export function tablePage(w: World): Sheet | null {
  const t = w.table;
  if (!t) return null;
  const c = w.camps[t.camp], x = weighTable(w, t), mine = ourSide(w, t), pile = (g: Good, side: "give" | "take"): Pile => ({ good: g, name: cap(CALLED[g]), n: t[side][g] ?? 0, act: `table:${side === "give" ? "ungive" : "untake"}:${g}` });
  const on = (side: "give" | "take") => GOODS.filter((g) => (t[side][g] ?? 0) > 0).map((g) => pile(g, side));
  const keys: Pile[] = w.home.keys.filter((k) => !t.party || true).map((k) => ({ good: "key", name: OPENS[k.opens], n: t.keys.includes(k.id) ? 1 : 0, act: `table:key:${k.id}` }));
  const has = GOODS.filter((g) => spare(w, t.camp, g) >= 1), have = GOODS.filter((g) => Math.floor((mine as Record<Good, number>)[g] ?? 0) >= 1), full = weigh(t.take) > t.room - 0.5;
  const tilt = x.is === "nothing" ? 0 : Math.max(-1, Math.min(1, Math.log(Math.max(0.05, x.ratio)) / 1.1));
  const told: Pile[] = tellable(w, t.camp).map((k) => ({ good: "talk", name: TELLS[k].name, n: t.told?.includes(k) ? 1 : 0, act: `table:tell:${k}` }));
  const after: Pile[] = wouldSellKey(w, c) ? keysOf(c).map((k) => ({ good: "key", name: OPENS[k.opens], n: t.after?.includes(k.id) ? 1 : 0, act: `table:after:${k.id}` })) : [];
  const empty = !on("give").length && !on("take").length && !t.after?.length && !t.keys.length && !t.told?.length;
  const items: Choice[] = [
    { icon: "trade", word: "Shake on it", says: x.is === "yes" ? "they'd take that" : x.is === "over" ? "it's more than they asked" : empty ? "there's nothing on the table" : "they won't, yet", act: "table:strike", off: x.ratio < 1 || empty, best: x.ratio >= 1 && !empty },
    { icon: "talk", word: "What would you take for it?", says: "let them say", act: "table:fill", off: (!on("take").length && !t.after?.length) || x.ratio >= 1 },
  ];
  const blocks: Block[] = [
    { is: "portrait", who: speaker(w, t), words: `“${t.says ?? x.says}”` },
    { is: "balance", theirs: [...on("take"), ...after.filter((k) => k.n)], ours: [...on("give"), ...keys.filter((k) => k.n), ...told.filter((k) => k.n)], tilt },
    { is: "choices", items },
    head(`What ${c.name} can spare`), { is: "piles", from: "theirs", piles: [...has.map((g): Pile => ({ good: g, name: cap(CALLED[g]), n: spare(w, t.camp, g) - (t.take[g] ?? 0), act: `table:take:${g}`, off: full || spare(w, t.camp, g) - (t.take[g] ?? 0) < 1 })), ...after.filter((k) => !k.n).map((k) => ({ ...k, n: 1 }))] },
    head(t.party ? "In the bags" : "What we could part with"), { is: "piles", from: "ours", piles: [...have.map((g) => ({ good: g, name: cap(CALLED[g]), n: Math.floor(((mine as Record<Good, number>)[g] ?? 0) - (t.give[g] ?? 0)), act: `table:give:${g}`, off: Math.floor(((mine as Record<Good, number>)[g] ?? 0) - (t.give[g] ?? 0)) < 1 })), ...keys.filter((k) => !k.n).map((k) => ({ ...k, n: 1 }))] },
  ];
  if (!have.length && !keys.length) blocks[blocks.length - 1] = words(t.party ? "Nothing. They only went to talk." : "Nothing we could do without.", { soft: true });
  if (told.length) blocks.push(head("What we could tell them"), { is: "piles", from: "ours", piles: told.filter((k) => !k.n).map((k) => ({ ...k, n: 1 })) });
  if (full) blocks.push(words("That's as much as anybody could carry.", { soft: true }));
  return { id: "table", title: cap(c.name), under: theyAre(w, t.camp), blocks };
}
const speaker = (w: World, t: Table) => {
  const c = w.camps[t.camp];
  return t.party ? c.leader : t.who && w.people[t.who] ? t.who : (c.seconds.find((id) => w.people[id] && !w.people[id].dead) ?? c.leader);
};
export { KEY_WORTH, ageOf, inWords };
