// Time. Half an hour at a time, everything that lasts moves on: home first, then the groups that are out, then the
// night, then whatever's next in the day. It stops the moment somebody needs you.
import { dayOf, hourOf, light, nextPart } from "./calendar";
import { answer, draw, put } from "./calls";
import { daysCamps, nightRaids } from "./camps";
import { bell } from "./bell";
import { daysFar } from "./far";
import { daysLent } from "./lent";
import { daysBeside } from "./beside";
import { daysGrudges, evening } from "./grudges";
import { daysHeld } from "./spies";
import { dice } from "./dice";
import { hourAtHome, morningAtHome } from "./home";
import { daysLives, succession } from "./lives";
import { beat, foretell, nightfall, over } from "./night";
import { heads, ours } from "./people";
import { dayInTown } from "./places";
import { comesBack } from "./script";
import { daysStory } from "./story";
import { partiesGo } from "./trips";
import type { World } from "./types";

export const STEP = 0.5;
/** Somebody's waiting for you, so nothing moves. */
export const stopped = (w: World) => w.calls.length > 0 || !!w.over || !!w.table || !!w.inside;

const passed = (from: number, to: number, hour: number) => {
  const next = dayOf(from) * 24 + hour + (hourOf(from) >= hour - 1e-9 ? 24 : 0);
  return next <= to + 1e-9;
};
/** Half an hour, or whatever's asked for. */
export function step(w: World, h = STEP) {
  const from = w.t, r = dice(w), day = dayOf(from), { dawn, dusk } = light(day);
  hourAtHome(w, h);
  w.t = from + h;
  partiesGo(w, h);
  if (w.siege) {
    if (!w.siege.done) beat(w);
    if (w.siege.done && !w.siege.played) over(w);
  }
  nightRaids(w);
  shortages(w);
  if (passed(from, w.t, Math.min(5, dawn))) {
    // a new day, before anyone's up
    w.record.days++;
    w.passing = null;
    dayInTown(w);
    daysLives(w);
    daysCamps(w);
    daysHeld(w);
    daysGrudges(w);
    daysBeside(w);
    daysLent(w);
    daysStory(w);
    daysFar(w);
    morningAtHome(w);
    forget(w);
    if (!w.people[w.leader] || w.people[w.leader].dead || w.people[w.leader].camp !== "home") {
      if (!w.calls.some((c) => c.what === "succession")) succession(w);
    }
    // what today has in it: usually one thing, sometimes none, seldom two
    w.flags.today = 7 + r.next() * 10;
    w.flags.today2 = r.chance(0.3) ? 9 + r.next() * 10 : 0;
  }
  if (passed(from, w.t, Math.min(14, dusk - 3))) foretell(w);
  for (const k of ["today", "today2"] as const) if (w.flags[k] && passed(from, w.t, w.flags[k])) {
    w.flags[k] = 0;
    if (!w.calls.length && !w.siege) something(w);
  }
  if (passed(from, w.t, dusk - 0.75)) evening(w);
  if (!w.siege && passed(from, w.t, dusk + 0.25)) {
    nightfall(w);
    bell(w);
  }
  for (const c of w.calls.slice()) if (c.until != null && w.t >= c.until) answer(w, c.id, -1);
  if (hourOf(w.t) > 6.5 && hourOf(w.t) < 21) comesBack(w);
  if (!ours(w).length && !w.home.settlers && !w.over) w.over = { at: w.t, how: "Nobody's left." };
  if (w.news.length > 260) w.news.splice(0, w.news.length - 220);
}
/** Something's run out. It's never left to happen quietly: somebody says so, and there's always something to be done. */
function shortages(w: World) {
  if (w.calls.length || w.siege) return;
  for (const [flag, what, wait] of [["thirsty", "dry", 60], ["hungry", "hungry", 84]] as const) {
    if ((w.flags[flag] ?? 0) >= 2 && w.t - (w.last[what] ?? -999) > wait && heads(w)) {
      put(w, what);
      return;
    }
  }
}
/** Forget whoever nobody will ever hear of again: strangers who came to nothing, and the long dead of other camps. */
function forget(w: World) {
  const keep = new Set([w.leader, ...w.calls.flatMap((c) => Object.values(c.who)), ...w.calls.map((c) => c.from ?? ""), ...w.parties.flatMap((g) => g.people), ...(w.due ?? []).flatMap((d) => Object.values(d.c.who)), ...Object.values(w.camps).flatMap((c) => [c.leader, ...c.seconds])]);
  for (const p of Object.values(w.people)) {
    const theirs = p.camp !== "home" && !p.away, gone = p.dead ? w.t - p.dead.at > 24 * 30 : p.camp === "";
    if (theirs && gone && !keep.has(p.id)) {
      delete w.people[p.id];
      for (const k of Object.keys(w.bonds)) if (k.split("|").includes(p.id)) delete w.bonds[k];
    }
  }
  for (const [k, b] of Object.entries(w.bonds)) {
    const [a, x] = k.split("|");
    if (!w.people[a] || !w.people[x] || (!b.tie && Math.abs(b.like) < 1.5 && Math.abs(b.spark) < 1)) delete w.bonds[k];
  }
}
/** Something happens. What sort of thing depends on what's been happening. */
function something(w: World) {
  const r = dice(w), day = dayOf(w.t), met = Object.values(w.camps).filter((c) => c.met === 2 && !c.gone).length;
  const decks = ["home", "lives", "camps", "story"] as const, weights = [3, 2.2, met ? 2 + met * 0.7 : 0, day > 3 ? 1.7 : 0];
  for (let i = 0; i < 3; i++) {
    const d = r.weighted(decks, weights);
    if (draw(w, d)) return;
    weights[decks.indexOf(d)] = 0;
  }
}
/** Let time go by, up to so many hours, or until somebody needs you. Says how long it was. */
export function pass(w: World, hours: number, until?: (w: World) => boolean): number {
  const from = w.t;
  while (w.t < from + hours - 1e-6 && !stopped(w)) {
    if (w.siege?.played) break;
    step(w, Math.min(STEP, from + hours - w.t));
    if (until?.(w)) break;
  }
  return w.t - from;
}
/** To the next part of the day. */
export const toNextPart = (w: World) => pass(w, nextPart(w.t) - w.t);
