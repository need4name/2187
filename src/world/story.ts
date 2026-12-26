// What's going on behind it all, and what anybody can work out about it. It moves in stages, always, whether or not
// anyone's looking; some things you do hurry it and some hold it up. Nothing here is ever said on screen.
import foundText from "../content/world/found.json";
import { dayOf } from "./calendar";
import { standsUp } from "./beside";
import { put } from "./calls";
import { KINDS, N, PLACES } from "./content";
import { clamp, dice } from "./dice";
import { mood, roomsOf } from "./home";
import { daysKeys, gathered, reachesSky } from "./keys";
import { die, tell } from "./lives";
import { looksOver } from "./metal";
import { able, athome, learn, mark, ours, stat, strainOn } from "./people";
import { teach } from "./script";
import { unshut } from "./shut";
import type { Person, World } from "./types";

export interface Found {
  id: string;
  called: string;
  says: string;
  in: string[]; // the sorts of place it might be in
}
export interface Pair {
  a: string;
  b: string;
  says: string; // what somebody makes of it
}
const text = unshut<{ found: Found[]; pairs: Pair[] }>(foundText.shut);
export const FOUND: Record<string, Found> = Object.fromEntries(text.found.map((f) => [f.id, f]));
export const PAIRS = text.pairs;
export const pairOf = (a: string, b: string) => PAIRS.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
export const tiedKey = (p: Pair) => `${p.a}|${p.b}`;
export const isTied = (w: World, a: string, b: string) => {
  const p = pairOf(a, b);
  return !!p && w.tied.includes(tiedKey(p));
};

/** Leave them lying about the town, one or two to a place. */
export function hideThem(w: World) {
  const r = dice(w);
  for (const f of text.found) {
    const l = PLACES.filter((p) => f.in.includes(p.kind) && w.places[p.id].paper.length < 2);
    if (l.length) w.places[r.pick(l.sort((a, b) => a.far - b.far).slice(0, 5)).id].paper.push(f.id);
  }
}
export function discover(w: World, id: string, who: string | null) {
  if (w.found.includes(id) || !FOUND[id]) return;
  w.found.push(id);
  w.last.found = w.t;
  w.home.stores.papers += 1;
  tell(w, "found", `Something for [the table|open:found]. "${FOUND[id].called}".`, who);
}

/** Two things tied together. If they belong, somebody says so, and it's a little harder for whatever it is. */
export function tieUp(w: World, a: string, b: string, who: string | null): string | null {
  const p = pairOf(a, b);
  if (!p || !w.found.includes(a) || !w.found.includes(b)) {
    w.flags.study = Math.max(0, (w.flags.study ?? 0) - 1);
    return null;
  }
  if (w.tied.includes(tiedKey(p))) return p.says;
  w.tied.push(tiedKey(p));
  w.last.tied = w.t;
  w.below.slowed += 5;
  const by = who ?? thinker(w)?.id ?? null;
  tell(w, "story", p.says, by);
  if (by && w.people[by]) learn(w.people[by], "machines", 0.3);
  return p.says;
}
export const thinker = (w: World): Person | undefined => athome(w).filter((p) => p.sick < 60).sort((a, b) => able(w, b, "wits", "machines") + (b.job === "study" ? 4 : 0) - able(w, a, "wits", "machines") - (a.job === "study" ? 4 : 0))[0];
/** Somebody sits up with it. Sooner or later they see that two of the things on the table belong together. */
function study(w: World) {
  const need = 7 + w.tied.length * 1.6;
  if ((w.flags.study ?? 0) < need) return;
  const can = PAIRS.filter((p) => w.found.includes(p.a) && w.found.includes(p.b) && !w.tied.includes(tiedKey(p))), who = athome(w).find((p) => p.job === "study");
  w.flags.study = need * 0.4;
  if (!can.length || !who) return;
  w.flags.study = 0;
  const p = dice(w).pick(can);
  if (who.id !== w.leader && !w.calls.length) put(w, "thinks", { who: { a: who.id, one: FOUND[p.a].called.toLowerCase(), two: FOUND[p.b].called.toLowerCase(), p: `${p.a}|${p.b}` } });
  else tieUp(w, p.a, p.b, who.id);
}

// ------------------------------------------------------------------------------------------ the stages
export const LAST = 5;
export function lasts(w: World): number {
  const b = w.below;
  return Math.max(N.phaseDays[b.phase] * 0.45, (N.phaseDays[b.phase] ?? 60) * [1.25, 1, 0.8][w.hard] + Math.min(b.slowed, 60) - Math.min(b.helped, 40));
}
export function daysStory(w: World) {
  const b = w.below, r = dice(w), day = dayOf(w.t), len = b.phase < LAST ? lasts(w) : 1e9, u = clamp((day - b.began) / len, 0, 1);
  study(w);
  looksOver(w);
  const run = 100 / len;
  if (b.phase < 2 && w.flags.onlist) b.slowed = Math.max(-6, b.slowed - 0.08); // somebody handed over the list
  if (b.phase === 0) b.seen = clamp(b.seen + run);
  if (b.phase === 1) b.keys = clamp(b.keys + run);
  if (b.phase === 2) b.power = clamp(b.power + run);
  if (b.phase === 3) b.hands = clamp(b.hands + run);
  // who they've got hold of
  if (b.phase >= 2) for (const c of Object.values(w.camps)) if (c.temper !== "machines" && !c.gone) c.held = clamp(c.held + (b.phase >= 3 ? 0.5 : 0.18) * (1 + ((c.towards.glass ?? 0) + 20) / 100) * (0.6 + r.next() * 0.8));
  if (b.phase >= 2) for (const p of PLACES) if (KINDS[p.kind].watched) w.places[p.id].left.charge = 0;
  if (b.phase === 4) w.dead.town = Math.max(w.dead.first * 0.12, w.dead.town * 0.974);
  else w.dead.town = Math.min(w.dead.first * 1.15, w.dead.town + r.next() * 3.2);
  if (b.phase >= 3) for (const p of ours(w)) for (const i of p.implants) if (i.odd && r.chance(0.025)) {
    strainOn(p, 5);
    p.tired = clamp(p.tired + 12);
    p.last.odd = w.t;
  }
  if (u >= 1 && b.phase < LAST) {
    b.phase++;
    b.began = day;
    b.slowed = 0;
    b.helped *= 0.4;
    if (b.phase === 2) gathered(w);
    if (b.phase === LAST) theTurn(w);
  }
  daysKeys(w);
  if (b.phase === LAST) afterwards(w);
}

/** It stops waiting. */
function theTurn(w: World) {
  const r = dice(w);
  w.below.turned = w.t;
  w.flags.turnnights = 0;
  w.flags.nextBig = dayOf(w.t);
  w.flags.bigs = Math.max(w.flags.bigs ?? 0, 5);
  w.dead.town = Math.max(w.dead.town, w.dead.first * 0.55);
  put(w, "turn", {});
  standsUp(w);
  for (const c of Object.values(w.camps)) if (!c.gone && c.temper !== "machines" && c.held > 58) {
    const was = c.pacts.length;
    c.pacts = [];
    if (was || r.chance(0.5)) {
      c.war = w.t;
      if (c.met) tell(w, "camp", `Nobody's answering at ${c.name}. There's somebody standing on the wall. They haven't moved all day.`);
    }
  }
  const glass = Object.values(w.camps).find((c) => c.temper === "machines");
  if (glass && !glass.gone) {
    glass.pacts = [];
    glass.war = w.t;
  }
  if (w.flags.theirwall) {
    // what they put up for us, they've taken down
    w.home.wall.east = { ...w.home.wall.east, tier: 0, health: Math.min(w.home.wall.east.health, 22) };
    w.flags.theirwall = 0;
    tell(w, "warn", "The plate's off the east side. Every bolt, undone, and laid out in a row.", null);
    mood(w, "They took their wall back", -12);
  }
  for (const p of ours(w)) if (p.implants.some((i) => i.odd) || (p.chip && !w.flags[`cutout:${p.id}`])) {
    if (r.chance(p.chip ? 0.55 : 0.4)) {
      p.last.froze = w.t;
      p.hurt = clamp(p.hurt + 30);
      strainOn(p, 24);
      mark(w, p, "dark");
    }
  }
}
/** The days after. It gets worse until somebody finds a way to finish it, or it gives up trying. */
function afterwards(w: World) {
  if (w.flags.ended || w.over) return;
  const since = (w.t - (w.below.turned ?? w.t)) / 24;
  if ((w.flags.nextBig ?? 0) > dayOf(w.t) + 3) w.flags.nextBig = dayOf(w.t) + 3;
  const can: string[] = [];
  if (isTied(w, "cables", "quietstreet")) can.push("end_dark");
  if (isTied(w, "keys", "mirrors") && reachesSky(w)) can.push("end_sky");
  if (isTied(w, "waver", "pad") && w.below.friend >= 3) can.push("end_other");
  if (w.coalition && Object.values(w.camps).filter((c) => !c.gone && c.pacts.some((p) => p.kind === "together") && c.held < 58).length >= 2) can.push("end_table");
  // it waits its turn behind whatever else wants answering, but it never waits for a quiet morning: there may not be one
  if (w.calls.some((c) => c.what.startsWith("end_"))) return;
  for (const id of can) if (since > 2 && w.last[id] == null && put(w, id, {})) return;
  if (since > 5 && w.last.end_join == null && (w.home.spirits < 45 || since > 9) && put(w, "end_join", {})) return;
  if (since > 17) ending(w, "held");
}
export function ending(w: World, how: string) {
  if (w.flags.ended) return;
  w.flags.ended = 1;
  w.flags[`ending:${how}`] = 1;
  w.flags.tonight = 0;
  w.flags.nextBig = dayOf(w.t) + 25;
  w.below.phase = LAST;
  if (how !== "join") {
    w.dead.town = how === "held" ? w.dead.town * 0.6 : w.dead.first * 0.04;
    for (const c of Object.values(w.camps)) {
      c.held = 0;
      if (c.war != null && c.temper !== "machines") c.war = null;
    }
    mood(w, "It's over", 26, 0.2);
  }
  put(w, `after_${how}`, {});
}
teach({
  slow: (w, _, [n]) => void (w.below.slowed += Number(n)),
  helps: (w, _, [n]) => void (w.below.helped += Number(n)),
  tieup: (w, c) => {
    const [a, b] = c.who.p.split("|");
    tieUp(w, a, b, c.from);
  },
  ending: (w, _, [how]) => ending(w, how),
  over: (w, _, [how]) => void (w.over = { at: w.t, how }),
  /** Somebody goes to finish it. The better they are at what it takes, the likelier they come back. */
  goes: (w, c, [who, how, need]) => {
    const p = w.people[c.who[who] ?? who], r = dice(w);
    if (!p) return;
    if (!r.chance(clamp(0.2 + stat(w, p, (need as "nerve") ?? "nerve") * 0.07, 0.1, 0.9))) {
      p.out = "x";
      die(w, p, "outside");
    }
    ending(w, how);
  },
  cutout: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p) return;
    p.hurt = clamp(p.hurt + 34);
    p.chip = false;
    w.flags[`cutout:${p.id}`] = 1;
    if (p.id === w.leader) w.chipped = false;
    mark(w, p, "survivor");
  },
  plain: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) p.implants = p.implants.filter((i) => !i.odd);
  },
});
export { roomsOf };
