// Somebody's morning, still going round in a box on a wall for anybody who can see it, a minute or two at a time: you say
// whether they go on watching. Whatever's put away in one is put away somewhere real, and it's still there. The words are
// scrambled in the data, like everything else about that day.
import kept from "../content/world/mornings.json";
import { dayOf } from "./calendar";
import { put } from "./calls";
import { PLACE, PLACES } from "./content";
import { clamp, dice } from "./dice";
import { tell } from "./lives";
import { learn, strainOn } from "./people";
import { emptied, partyPeople, type Search } from "./places";
import { ASKS, teach } from "./script";
import { unshut } from "./shut";
import { discover } from "./story";
import type { Call, Good, Party, World } from "./types";
import { capitals } from "./words";

export interface Morning {
  id: string;
  kinds: string[]; // the sorts of place it's about
  good: Good;
  much: number;
  unseen?: boolean; // only somewhere nobody's been yet
  at: string[]; // the time, and how many were watching
  says: string[];
  after: string;
  told: string; // what they know about the place from then on
  there?: string; // what's said when it turns out to be so
}
const text = unshut<{ mornings: Morning[]; today: { at: string; says: string[]; turn: string; still: string } }>(kept.shut);
export const MORNINGS: Record<string, Morning> = Object.fromEntries(text.mornings.map((m) => [m.id, m]));
export const TODAY = text.today;

const flag = (id: string) => `morning:${id}`;
/** Somewhere it could be about: near enough to go to, and not turned out already. */
function whereabouts(w: World, m: Morning): string | null {
  const l = PLACES.filter((p) => {
    const at = w.places[p.id];
    return m.kinds.includes(p.kind) && p.far < 3200 && !at.mine && !at.told && !(at.known === 3 && emptied(at)) && !(m.unseen && (at.known > 1 || at.been != null));
  }).sort((a, b) => a.far - b.far);
  return l.length ? dice(w).pick(l.slice(0, 2)).id : null;
}
/** The ones nobody's been through yet that are about somewhere. */
const waiting = (w: World) => text.mornings.filter((m) => !w.flags[flag(m.id)] && PLACES.some((p) => m.kinds.includes(p.kind) && !w.places[p.id].mine));
/** There's one that isn't like the others. It only starts up once they've seen a few, and things are further on. */
const todays = (w: World) => !w.flags["morning:today"] && (w.flags.mornings ?? 0) >= 3 && w.below.phase > 0 && w.below.phase < 5;
ASKS.mornings = (w) => waiting(w).length + (todays(w) ? 1 : 0);

const say = (w: World, who: string, says: string) => (w.passing = { who, camp: null, says, at: w.t });
/** The next bit of it. */
function show(w: World, c: Call, id: string, at: string, step: 1 | 2 | 3) {
  const m = MORNINGS[id];
  put(w, `morning_${step}`, { party: c.who.party, who: { a: c.who.a, clock: m.at[step - 1], line: m.says[step - 1].replace("{place}", PLACE[at].called), morning: id, at } });
}
const today = (w: World, c: Call, what: "morning_today" | "morning_coat") => put(w, what, { party: c.who.party, who: { a: c.who.a, clock: TODAY.at, line: TODAY.says[what === "morning_today" ? 0 : 1], morning: "today", at: "" } });
/** Nobody's quite where they thought they were, straight after. Better if there's somebody there to mind the kerb. */
function round(w: World, c: Call, says: string) {
  const a = w.people[c.who.a], g = w.parties.find((x) => x.id === c.who.party);
  if (dice(w).chance(g && partyPeople(w, g).length > 1 ? 0.1 : 0.32)) {
    a.hurt = clamp(a.hurt + 7, 0, 96);
    return say(w, a.id, "There's a wall there. There wasn't, where I was.");
  }
  say(w, a.id, says);
}
teach({
  /** "morning start" ("morning start leader" when it's you), "morning on", "morning back" and "morning out"; and for the last one, "coat", "turn" and "still". */
  morning: (w, c, [what, you]) => {
    if (you === "leader") c.who.a = w.leader;
    const a = w.people[c.who.a], id = c.who.morning, at = c.who.at;
    if (!a) return;
    if (what === "start") {
      if (todays(w)) {
        w.flags["morning:today"] = 1;
        return void today(w, c, "morning_today");
      }
      const l = waiting(w).flatMap((m) => {
        const p = whereabouts(w, m);
        return p ? [{ m, p }] : [];
      });
      if (!l.length) return void say(w, a.id, "It's stopped. It must have seen me coming.");
      const { m, p } = dice(w).pick(l);
      w.flags[flag(m.id)] = 1;
      strainOn(a, 2);
      return show(w, c, m.id, p, 1);
    }
    if (what === "on" && c.what === "morning_1") {
      const m = MORNINGS[id], p = w.places[at];
      // they've seen where it was put. It'll be there yet: nobody else was looking
      p.told = { what: id, by: a.id, at: w.t };
      p.left[m.good] = (p.left[m.good] ?? 0) + m.much;
      p.known = Math.max(p.known, 1) as 1;
      learn(a, "machines", 0.2);
      strainOn(a, 2);
      return show(w, c, id, at, 2);
    }
    if (what === "on") {
      w.flags.mornings = (w.flags.mornings ?? 0) + 1;
      learn(a, "machines", 0.2);
      strainOn(a, 8);
      return show(w, c, id, at, 3);
    }
    if (what === "back") {
      if (w.flags.mornings >= 3) discover(w, "mornings", a.id);
      return round(w, c, MORNINGS[id].after);
    }
    if (what === "coat") return void today(w, c, "morning_coat");
    if (what === "turn" || what === "still") {
      strainOn(a, what === "turn" ? 8 : 12);
      if (what === "still") learn(a, "machines", 0.5);
      discover(w, "watching", a.id);
      return void say(w, a.id, what === "turn" ? TODAY.turn : TODAY.still);
    }
    // out of it before there was anything to see: it'll be going round again next time
    if (c.what === "morning_1") w.flags[flag(id)] = 0;
  },
});

/** How long a boy can live on peaches. */
const PEACHES = 45 * 24;
/** Somebody'd seen where it was put, and now they've been and looked. True if there's something to be asked about it. */
export function whereTheySaid(w: World, g: Party, s: Search): boolean {
  const p = g.to.kind === "place" ? w.places[g.to.id] : null, left = partyPeople(w, g), told = p?.told;
  if (!p || !told || !left.length || s.shut || (s.left && (s.fight?.left ?? 0) > 1)) return false;
  const m = MORNINGS[told.what], by = w.people[told.by];
  if (!m.there) {
    delete p.told;
    return !!put(w, w.t - told.at > PEACHES ? "peaches_late" : "peaches", { party: g.id, who: { a: left[0].id } });
  }
  if ((s.got[m.good] ?? 0) < 1) return false;
  delete p.told;
  const mine = by?.id === left[0].id;
  tell(w, "found", capitals(m.there.replace(/\{name\}(?=\.)/, mine ? "me" : "{name}").replace("{name}", mine ? "I" : by?.id === w.leader ? "you" : (by?.name ?? "they"))), left[0].id);
  return false;
}
/** Something somebody saw, that nobody's been to look for: the one they've been thinking about longest. */
export function stillThere(w: World): { place: string; what: Morning; by: string; days: number } | null {
  const l = PLACES.filter((p) => w.places[p.id].told && !w.places[p.id].mine).sort((a, b) => w.places[a.id].told!.at - w.places[b.id].told!.at);
  const boy = l.find((p) => !MORNINGS[w.places[p.id].told!.what].there) ?? l[0], t = boy && w.places[boy.id].told;
  return t ? { place: boy.id, what: MORNINGS[t.what], by: t.by, days: dayOf(w.t) - dayOf(t.at) } : null;
}
