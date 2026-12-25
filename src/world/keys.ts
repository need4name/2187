// Keys to what's left of before (bible 3 and 9). One starts something up, once, and stays in the lock; or it's worth a
// great deal to somebody else. Who's holding them matters more than anybody lets on.
import { because, likeOf } from "./camps";
import { PLACE, PLACES } from "./content";
import { clamp } from "./dice";
import { mood, STARTS } from "./home";
import { tell } from "./lives";
import { teach } from "./script";
import { arrive } from "./trips";
import type { Camp, Key, World } from "./types";

/** What another camp's got hold of. */
export const keysOf = (c: Camp): Key[] => c.keys ?? [];
/** They'd part with one, for enough, to somebody they've come to like. Never the machines. */
export const wouldSellKey = (w: World, c: Camp) => c.temper !== "machines" && c.war == null && (likeOf(w, c.id) >= 18 || c.pacts.some((p) => p.kind !== "peace"));
/** Theirs, and then not theirs. */
export function takeKey(w: World, c: Camp, id: string): Key | null {
  const k = keysOf(c).find((x) => x.id === id);
  if (!k) return null;
  c.keys = keysOf(c).filter((x) => x !== k);
  w.below.slowed += 9;
  return k;
}
export function giveKey(w: World, c: Camp, k: Key) {
  c.keys = [...keysOf(c), k];
  if (c.temper !== "machines" && c.held <= 55) return;
  w.below.helped += 9;
  w.below.keys = clamp(w.below.keys + 14);
}
/** One that opens the sky, ours, or belonging to somebody who's thrown in with us. */
export const reachesSky = (w: World) => [...w.home.keys, ...Object.values(w.camps).filter((c) => !c.gone && c.pacts.some((p) => p.kind === "together")).flatMap(keysOf)].some((k) => k.opens === "sky");

/** A key of ours that would start this place up. */
export const keyFor = (w: World, id: string): Key | null => {
  const what = STARTS[PLACE[id]?.kind ?? ""];
  return what && w.places[id].on == null && !(what === "power" && w.below.phase >= 2) ? (w.home.keys.find((k) => k.opens === what) ?? null) : null;
};
/** Somewhere we know of that one of our keys would start. */
export const toStart = (w: World) => PLACES.filter((p) => STARTS[p.kind] && w.places[p.id].known > 0 && keyFor(w, p.id)).sort((a, b) => a.far - b.far)[0] ?? null;

function startUp(w: World, id: string, loudly: boolean, who: string) {
  const k = keyFor(w, id), what = STARTS[PLACE[id].kind];
  if (!k) return;
  w.home.keys = w.home.keys.filter((x) => x !== k);
  w.places[id].on = w.t;
  if (what === "power") w.below.helped += 5; // somebody was going to have to
  mood(w, what === "power" ? "The night the lights came on" : "Water, out of a tap", 10, 0.25);
  if (loudly) for (const c of Object.values(w.camps)) if (!c.gone && c.temper !== "machines") because(w, c.id, what === "power" ? "You put the lights back on" : "You got the taps going", 9, 0.06);
  const says = what === "power" ? "There was a hum you could feel in your teeth. Then every light on the street came on at once, and about half of them went pop." : "It coughed for ten minutes. It ran brown, and then it ran clear, and then somebody drank some, which nobody had told them to do.";
  tell(w, "home", says, who);
  w.passing = { who, camp: null, says, at: w.t };
}
/** Every day: they can be heard, for one thing. And there's somebody else who wants them. */
export function daysKeys(w: World) {
  const b = w.below, glass = Object.values(w.camps).find((c) => c.temper === "machines" && !c.gone);
  for (const p of PLACES) {
    const at = w.places[p.id];
    if (at.on == null) continue;
    at.loud = Math.max(at.loud, 24);
    const what = STARTS[p.kind];
    if (!(what === "power" ? b.phase >= 2 && w.t - at.on > 24 * 6 : b.phase >= 5)) continue;
    at.on = undefined;
    if (glass) giveKey(w, glass, { id: `on_${p.id}`, opens: what, from: p.id });
    tell(w, "home", what === "power" ? "The lights have stopped. They went out one street at a time, going away from us. There's nobody in the power yard, and there's no key in the lock." : "The taps coughed, and that was that. There's nobody up at the water works. There's no key in the lock, either.");
  }
}
/** The month they went round for them. */
export function gathered(w: World) {
  const glass = Object.values(w.camps).find((c) => c.temper === "machines" && !c.gone);
  if (!glass) return;
  for (const c of Object.values(w.camps)) if (c !== glass && !c.gone && keysOf(c).length) {
    glass.keys = [...keysOf(glass), ...keysOf(c)];
    c.keys = [];
    if (c.met) tell(w, "camp", `Somebody's had the key out of the safe at ${c.name}. The safe was locked. It's still locked.`);
  }
}

teach({
  startup: (w, c, [how]) => {
    const g = w.parties.find((p) => p.id === c.who.party);
    if (g?.to.kind === "place") startUp(w, g.to.id, how === "loudly", g.people[0]);
  },
  /** Leave the slot alone, and get on with whatever they came for. */
  carryon: (w, c) => {
    const g = w.parties.find((p) => p.id === c.who.party);
    if (g) arrive(w, g);
  },
});
