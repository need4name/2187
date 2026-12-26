// Every page there is, by its name.
import type { Game } from "../game/types";
import { dateOf, dayOf } from "../world/calendar";
import { heads, ours } from "../world/people";
import type { Good, Post } from "../world/types";
import { cap, inWords, plural } from "../world/words";
import { strung, tie, words, type Block, type Sheet } from "./blocks";
import { betweenPage, campPage, campsPage, tablePage, togetherPage } from "./camps";
import { bagsPage, friendPage, partyPage } from "./going";
import { buildingPage, homePage, metalPage, needlePage, spiritsPage, storesPage, townPage, wallPage, workPage, worksPage } from "./home";
import { everyonePage, fitPage, jobsPage, metalKnown, metalSays, personPage } from "./people";
import { reportPage } from "./report";
import { farPage } from "./far";
import { foundPage } from "./story";

/** Saved games, as far as the pages need to know about them. */
export interface Kept {
  slots: ({ says: string; at: string } | null)[];
  auto: { says: string; at: string } | null;
  /** the sound's off */
  quiet?: boolean;
}
/** The one switch there is. */
export const soundSays = (kept: Kept) => words(kept.quiet ? `It's quiet. ${tie("Turn the sound on", "sound")}` : tie("Turn the sound off", "sound"), { soft: true });
export function savesPage(kept: Kept): Sheet {
  return {
    id: "saves", title: "Save, or start again", under: "It saves itself every part of the day. These are for keeping.",
    blocks: [
      { is: "goods", rows: kept.slots.map((s, i) => ({ good: s ? "papers" : "wait", name: s ? s.says : "Nothing here", much: "", says: s?.at ?? "", act: s ? `open:slot:${i}` : `save:${i}` })) },
      { is: "choices", items: [{ icon: "door", word: "Put it in a file", says: "to keep somewhere else", act: "export" }, { icon: "home", word: "Back to the start", says: "this one's kept", act: "title" }] },
      soundSays(kept),
    ],
  };
}
const slotPage = (kept: Kept, i: number): Sheet | null => {
  const s = kept.slots[i];
  return s ? { id: `slot:${i}`, title: s.says, under: s.at, blocks: [{ is: "choices", items: [{ icon: "papers", word: "Save over it", says: "that one's gone, then", act: `save:${i}`, bad: true }, { icon: "home", word: "Go back to it", says: "and lose where we are now", act: `load:${i}`, bad: true }] }] } : null;
};
/** How somebody went, in as few words as it takes. */
const WENT: Record<string, string> = { fever: "a fever", age: "asleep", outside: "outside", wall: "at the wall", bite: "bitten", walked: "bitten", sat: "bitten", shut: "bitten", turned: "turned", table: "on the table", hunger: "hungry", thirst: "thirsty", people: "killed" };
/** The end of it: how long, and everybody who was there. */
export function overPage(g: Game): Sheet {
  const { w } = g, r = w.record, t = w.home.tally, at = dateOf(dayOf(w.over?.at ?? w.t)), left = heads(w), how = w.over?.how ?? "", title = left ? "That's the end of it" : "Nobody's left";
  const were = Object.values(w.people).filter((p) => p.dead && p.camp === "home").sort((a, b) => a.dead!.at - b.dead!.at), still = ours(w), strangers = Math.max(0, t.buried - were.length);
  const blocks: Block[] = how && how !== `${title}.` ? [words(how, { big: true })] : [];
  const times = `${cap(inWords(r.days))} ${plural(r.days, "day")}, ${inWords(r.raids)} ${plural(r.raids, "trip")} out, and ${t.born ? `${inWords(t.born)} born` : "nobody born"}.`;
  blocks.push(words(times));
  if (still.length) blocks.push({ is: "head", words: "Everybody who went in" }, { is: "faces", faces: still.map((p) => ({ who: p.id, name: p.name, says: "" })) });
  if (still.length && w.home.settlers > 0) blocks.push(words(`And ${inWords(w.home.settlers)} more, and every one of them had a name.`, { soft: true }));
  if (were.length) blocks.push({ is: "head", words: still.length ? "And who didn't get that far" : "Everybody who was here" }, { is: "faces", faces: were.map((p) => ({ who: p.id, name: p.name, says: `${WENT[p.dead!.how] ?? "gone"}, ${dateOf(dayOf(p.dead!.at)).month}` })) });
  if (strangers) blocks.push(words(`And ${inWords(strangers)} more whose names we never wrote down.`, { soft: true }));
  blocks.push({ is: "choices", items: [{ icon: "home", word: "Go back to a save", says: "if you kept one", act: "open:saves" }] });
  return { id: "over", title, under: `${at.says} ${at.year}.`, blocks };
}

export function page(g: Game, id: string, kept: Kept = { slots: [null, null, null], auto: null }): Sheet | null {
  const s = written(g, id, kept);
  return s && strung(s);
}
function written(g: Game, id: string, kept: Kept): Sheet | null {
  const { w, ui } = g, [kind, rest = ""] = id.split(/:(.*)/), person = w.people[rest];
  switch (kind) {
    case "home": return homePage(w);
    case "people": return everyonePage(w);
    case "person": return person ? personPage(w, rest) : null;
    case "jobs": return person && !person.dead ? jobsPage(w, rest) : null;
    case "fit": return person && !person.dead && w.home.implants.length ? fitPage(w, rest) : null;
    case "metal": return metalPage(w, (i) => `${metalSays(i)} ${metalKnown(w, i)}`.trim());
    case "needle": return needlePage(w);
    case "stores": return storesPage(w);
    case "spirits": return spiritsPage(w);
    case "works": return worksPage(w);
    case "work": return workPage(w, rest);
    case "building": return buildingPage(w, rest);
    case "wall": return wallPage(w, (rest || null) as Post | null);
    case "town": return townPage(w, (rest || null) as Good | null);
    case "camps": return campsPage(w);
    case "camp": return campPage(w, rest);
    case "between": return betweenPage(w);
    case "together": return togetherPage(w);
    case "table": return tablePage(w);
    case "friend": return ui.plan ? friendPage(w, ui.plan) : null;
    case "bags": return ui.plan?.to.kind === "camp" ? bagsPage(w, ui.plan) : null;
    case "party": return partyPage(w, rest);
    case "far": return farPage(w);
    case "found": return foundPage(w, ui.tying);
    case "report": return reportPage(w, ui.report.from, ui.report.title === "The last few days" && w.t - ui.report.from > 24 * 7 ? "Lately" : ui.report.title);
    case "saves": return savesPage(kept);
    case "slot": return slotPage(kept, Number(rest));
    case "over": return overPage(g);
  }
  return null;
}
