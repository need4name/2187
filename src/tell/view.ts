// The whole screen as plain data, made from the game: what the line says, whose faces are where, what the big button
// does, the note, the answers and the page that's open. The interface draws this and nothing else.
import { asking, answersTo, idle, justSaid, noteOf } from "./calls";
import { meanwhile, waits, type Choice, type Face, type Note, type Sheet, type Words } from "./blocks";
import { along, facts, sentence, setOut, toPick, whereabouts, whySays } from "./going";
import { daysWork, line, lineParts, today } from "./home";
import { insideView } from "./inside";
import { openingView } from "./opening";
import { page, type Kept } from "./pages";
import { siegeFaces, siegeLine, siegeNote, siegeTags } from "./night";
import { state } from "./people";
import { walkView } from "./walk";
import type { Foot } from "../game/foot";
import type { Game } from "../game/types";
import { MOST_OUT, stakeStop } from "../game/acts";
import { dateOf, hourOf, isDark, light, dayOf, nextPart, partOf } from "../world/calendar";
import { stopped } from "../world/advance";
import { TIERS } from "../world/content";
import { costOf } from "../world/home";
import { around } from "../world/land";
import { athome, heads } from "../world/people";
import { cap, inWords } from "../world/words";
import { reckon } from "../world/trips";
import { buildingOf } from "../world/home";

export type Mode = "inside" | "home" | "plan" | "stake" | "siege" | "asked" | "over" | "walk" | "title";
export interface Tile {
  id: string; // "home" or a group's
  who: string; // whose face; "home" for the church
  with: string[];
  name: string;
  says: string;
  late: boolean;
  bad: boolean;
  act: string;
  on: boolean;
}
export interface Due {
  party: string;
  who: string;
  hour: number;
  late: boolean;
  tomorrow: boolean;
}
export interface Big {
  what: "sun" | "lamp" | "stop" | "send" | "build" | "step" | "wait";
  word: string;
  act: string;
  off?: boolean;
}
export interface View {
  mode: Mode;
  dark: boolean;
  clock: number;
  dawn: number;
  /** when the dead are about, if it isn't just at night */
  dead?: "none" | number;
  dusk: number;
  today: string;
  due: Due[];
  line: Words;
  /** how long the food and water will last, for where there's room to say it by itself; and what else the line says */
  stores: { name: string; act: string; much: string; bad: boolean }[];
  rest: Words;
  /** what a sentence would mean, one short line each */
  facts: { says: string; bad: boolean }[];
  faces: Face[];
  tiles: Tile[] | null;
  big: Big;
  /** the quieter button beside it */
  small: { icon: string; word: string; act: string } | null;
  note: Note | null;
  tags: Choice[];
  sheet: Sheet | null;
  /** can the page be closed, or is it waiting for an answer? */
  shut: "back" | "shut" | null;
  /** somebody needs you: the map goes dim */
  dim: boolean;
  said: string;
  running: boolean;
  /** the days are going by: how many so far */
  days: number | null;
}

export function view(g: Game, kept?: Kept, foot: Foot | null = null): View {
  const v = make(g, kept, foot);
  return v.line === line(g.w) ? v : { ...v, rest: v.line };
}
function make(g: Game, kept: Kept | undefined, foot: Foot | null): View {
  const { w, ui } = g, t = w.t + g.ahead, day = dayOf(t), lit = light(day), days = ui.run?.kind === "days" ? Math.floor((w.t - ui.run.from) / 24) : null, dark = isDark(t) && days === null, c = asking(w), top = ui.pages[ui.pages.length - 1];
  const base: View = {
    mode: "home", dark, clock: days === null ? hourOf(t) : 12, dawn: lit.dawn, dusk: lit.dusk, today: today(w), due: [], line: days === null ? line(w) : `**${cap(inWords(days))} ${days === 1 ? "day" : "days"} gone.** It's ${dateOf(day).says}.`, stores: lineParts(w).stores, rest: days === null ? [lineParts(w).outside, lineParts(w).rest].filter(Boolean).join(" ") || today(w) : "", facts: [], faces: [], tiles: null,
    big: { what: "sun", word: sunWord(w.t), act: "sun" }, small: { icon: "home", word: "Home", act: "open:home" }, note: null, tags: [], sheet: null, shut: null, dim: false, said: ui.answered, running: !!ui.run, days,
  };
  for (const p of w.parties) {
    const lead = p.people.map((id) => w.people[id]).find((q) => q && !q.dead);
    if (lead) base.due.push({ party: p.id, who: lead.id, hour: hourOf(p.due), late: t > p.due + 0.5, tomorrow: dayOf(p.due) > day });
  }
  if (w.over) return { ...base, mode: "over", sheet: page(g, ["saves", "slot"].includes(top?.split(":")[0] ?? "") ? top : "over", kept), shut: ui.pages.length ? "back" : null, line: "", rest: "", stores: [], due: [], dim: true, big: { what: "sun", word: "Begin again", act: "title" }, small: null };

  if (w.opening) return openingView(g, base);
  if (w.inside) return insideView(g, base);
  if (w.siege?.played) {
    const s = w.siege;
    const v: View = { ...base, mode: "siege", line: siegeLine(w, g.ui.moving), faces: siegeFaces(g), note: siegeNote(w), tags: siegeTags(g), small: null, big: s.done ? { what: "sun", word: "Morning", act: "siege:over" } : ui.run ? { what: "stop", word: "Hold on", act: "siege:hold" } : { what: "lamp", word: "Go on", act: "siege:go" } };
    return c ? { ...v, ...ask(g, v) } : withPage(g, v, top, kept);
  }
  if (ui.stakes) {
    const s = ui.stakes, bits = s.more.filter((m) => !m.id).length, l = Math.round(around(s.ring)), days = Math.max(1, s.long * TIERS[0].days), wood = Math.round(s.long * TIERS[0].timber), stop = s.more.length ? (stakeStop(w, s.ring) ?? (w.home.works.some((x) => x.what === "long") ? "There's one being built already." : w.home.stores.timber + 0.5 < wood ? `It wants ${wood} timber.` : null)) : null;
    return {
      ...base, mode: "stake", faces: [], note: null,
      line: s.more.length ? `Round ${namesOf([...s.more.filter((m) => m.id).map((m) => buildingOf(m.id!).called), ...(bits ? [bits === 1 ? "that bit of ground" : `${inWords(bits)} bits of ground`] : [])])}. ${s.long} metres of new wall${s.long ? `, ${wood} timber and ${daysWork(days)}` : ""}.` : "Touch a building, or a bit of open ground, for the wall to go round.",
      facts: stop ? [{ says: stop, bad: true }] : s.more.length ? [{ says: `${l} metres to hold, all told.`, bad: false }] : [{ says: `It's ${Math.round(around(w.home.ring))} metres now.`, bad: false }],
      tags: s.more.length ? [{ icon: "back", word: "Pull the last one up", says: "and think again", act: "stake:undo" }] : [],
      big: { what: "build", word: "Build it", act: "stake:build", off: !s.more.length || !!stop || s.long < 1 }, small: { icon: "back", word: "Leave it", act: "stake:leave" },
    };
  }
  if (ui.plan) {
    const r = reckon(w, ui.plan), most = w.parties.length >= MOST_OUT;
    const v: View = { ...base, mode: "plan", line: sentence(w, ui.plan), facts: most ? [{ says: "Three groups out already. That's everybody who can go.", bad: true }] : facts(w, ui.plan), faces: toPick(w, ui.plan), big: { what: "send", word: "Send them", act: "plan:send", off: !!r.stop || most }, small: { icon: "back", word: "Leave it", act: "plan:leave" } };
    return withPage(g, v, top, kept);
  }

  if (foot && foot.mode !== "gone") {
    const v = walkView(g, foot, { ...base, note: ui.saying ? { who: ui.saying.who, where: ui.saying.where, words: ui.saying.words, party: ui.saying.party } : foot.mode === "there" ? justSaid(w) : null });
    return c ? { ...v, ...ask(g, v), small: null } : withPage(g, v, top, kept);
  }

  // --- at home, or watching them from above
  base.faces = homeFaces(g);
  if (w.parties.length) base.tiles = tiles(g);
  if (ui.run) {
    base.big = { what: "stop", word: ui.run.kind === "days" ? "Stop here" : "Wait", act: "stop" };
    base.note = ui.saying && ui.run.kind === "part" ? { who: ui.saying.who, where: ui.saying.where, words: ui.saying.words, party: ui.saying.party } : null;
    base.small = null;
  } else {
    base.note = ui.saying ? { who: ui.saying.who, where: ui.saying.where, words: ui.saying.words, party: ui.saying.party } : idle(w);
    base.big = { what: dark ? "lamp" : "sun", word: sunWord(w.t), act: "sun", off: stopped(w) };
  }
  if (c) return { ...base, ...ask(g, base) };
  return withPage(g, base, top, kept);
}
/** Somebody needs you: their note, the answers under it, and everything else stops. */
function ask(g: Game, v: View): Partial<View> {
  const { w, ui } = g, c = asking(w)!, top = ui.pages[ui.pages.length - 1], whole = top ? page(g, top) : null, sheet = whole && meanwhile(whole, c.from && w.people[c.from] ? `${w.people[c.from].name} is` : "Somebody's");
  const faces = v.faces.map((f) => (f.act && waits(f.act) && w.people[f.who] ? { ...f, act: `open:person:${f.who}` } : f));
  return { mode: "asked", faces, note: noteOf(w, c), tags: answersTo(c), dim: true, big: { ...v.big, what: "stop", word: "Stopped", act: "", off: true }, small: { icon: "home", word: "Home", act: "open:home" }, sheet, shut: sheet ? "shut" : null };
}
function withPage(g: Game, v: View, top: string | undefined, kept?: Kept): View {
  if (g.w.table) return { ...v, sheet: page(g, "table"), shut: null, note: null, tags: [], big: { ...v.big, off: true }, small: { icon: "back", word: "Leave it", act: "table:leave" } };
  const sheet = top ? page(g, top, kept) : null;
  return sheet ? { ...v, sheet, shut: g.ui.pages.length > 1 ? "back" : "shut" } : v;
}
const homeFaces = (g: Game): Face[] => {
  const { w } = g;
  return athome(w).slice().sort((a, b) => (a.id === w.leader ? -1 : b.id === w.leader ? 1 : Number(state(w, b).bad) - Number(state(w, a).bad) || (a.id < b.id ? -1 : 1))).map((p) => {
    const s = state(w, p);
    return { who: p.id, name: p.name, says: s.says, bad: s.bad, act: `open:person:${p.id}` };
  });
};
function tiles(g: Game): Tile[] {
  const { w } = g, n = heads(w) - w.parties.reduce((a, p) => a + p.people.length - Number(!!p.friend), 0), t = w.t + g.ahead;
  return [
    { id: "home", who: "home", with: [], name: "Home", says: `${inWords(n)} in`, late: false, bad: false, act: g.ui.look.at === "home" ? "open:home" : "look:home", on: g.ui.look.at === "home" },
    ...w.parties.filter((p) => setOut(w, p).length).map((p) => {
      const l = setOut(w, p), lead = l[0], late = t > p.due + 0.5;
      return { id: p.id, who: lead.id, with: l.slice(1).map((q) => q.id), name: lead.name, says: late ? "late" : p.holds ? "lying low" : p.rush ? "running" : p.state === "back" ? "coming home" : p.why === "talk" || p.why === "trade" || p.why === "look" || p.why === "raid" || p.why === "listen" || p.why === "clear" || p.why === "take" ? { talk: "talking", trade: "trading", look: "looking", raid: "raiding", listen: "listening", clear: "clearing", take: "clearing" }[p.why] : p.why === "anything" ? "scavenging" : p.why, late, bad: l.some((q) => q.hurt > 42 || (q.bite && !q.bite.gone && q.bite.known)), act: g.ui.look.at === "party" && g.ui.look.id === p.id ? `open:party:${p.id}` : `look:party:${p.id}`, on: g.ui.look.at === "party" && g.ui.look.id === p.id };
    }),
  ];
}
/** "To midday" */
/** The big button has to be short: "To midday", "To dawn", "To 2 a.m." */
export const sunWord = (t: number) => {
  const says = partOf(nextPart(t) + 0.01).says;
  return `To ${{ "the small hours": "2 a.m.", "before dawn": "5 a.m.", "first light": "dawn", afternoon: "2 p.m.", night: partOf(t).says === "nightfall" ? "8 p.m." : "nightfall" }[says] ?? says}`;
};
const namesOf = (l: string[]) => (l.length > 3 ? `${l.slice(0, 2).join(", ")} and ${inWords(l.length - 2)} more` : l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
export { along, whereabouts, whySays, cap, costOf };
