// Late on, one half of a couple starts folding things (bible 3.5). Once in a game, and there's quite often a lovely
// reason for it. What's said about it is in events/story.json.
import { put } from "./calls";
import { dayOf } from "./calendar";
import { dice } from "./dice";
import { FIRST_EIGHT } from "./content";
import { athome, isChild } from "./people";
import { teach } from "./script";
import type { Person, World } from "./types";

const DAY = 24, TOLD = 9;
const about = (w: World): string | null => Object.keys(w.flags).find((k) => k.startsWith("beside:"))?.slice(7) ?? null;
/** Whoever they're together with, if they're both here. */
function other(w: World, id: string): Person | null {
  for (const [k, b] of Object.entries(w.bonds)) if (b.tie === "together" && k.split("|").includes(id)) {
    const p = w.people[k.split("|").find((x) => x !== id)!];
    if (p && !p.dead && p.camp === "home" && !p.away) return p;
  }
  return null;
}
const done = (w: World, id: string) => {
  for (const k of ["beside", "hollow", "barred"]) delete w.flags[`${k}:${id}`];
};

export function daysBeside(w: World) {
  if (w.calls.length || w.below.phase < 2 || w.flags.ended) return;
  const id = about(w), r = dice(w);
  if (!id) {
    if (w.flags.besides || w.below.phase > 4 || dayOf(w.t) < 60 || !r.chance(0.045)) return;
    // it's never one of the first eight, and never whoever leads
    const l = athome(w).filter((p) => !isChild(w, p) && p.id !== w.leader && !FIRST_EIGHT.includes(p.id) && other(w, p.id) && !other(w, p.id)!.out);
    if (!l.length) return;
    const b = r.pick(l);
    if (!put(w, "s_folded", { who: { a: other(w, b.id)!.id, b: b.id } })) return;
    w.flags.besides = 1;
    w.flags[`beside:${b.id}`] = w.t;
    w.flags[`hollow:${b.id}`] = Number(r.chance(b.chip || b.implants.some((i) => i.odd) ? 0.85 : 0.5));
    return;
  }
  const b = w.people[id], a = b && other(w, id);
  if (!b || b.dead || b.camp !== "home" || !a) return done(w, id);
  if (w.flags[`beside:${id}`] < 0 || a.out || b.out || b.away || w.t - w.flags[`beside:${id}`] < TOLD * DAY || !r.chance(0.3)) return;
  const hollow = !!w.flags[`hollow:${id}`];
  if (!put(w, hollow ? "s_hand" : "s_table", { who: { a: a.id, b: id } })) return;
  if (hollow) w.flags[`beside:${id}`] = -1;
  else done(w, id);
}
/** The night it all stops waiting. */
export function standsUp(w: World) {
  const id = about(w), b = id ? w.people[id] : null, a = id ? other(w, id) : null;
  if (!id || !b || b.dead || b.camp !== "home" || b.out || b.away || !w.flags[`hollow:${id}`]) return;
  put(w, w.flags[`barred:${id}`] ? "s_knocking" : "s_opened", { who: { ...(a ? { a: a.id } : {}), b: id } });
  done(w, id);
}
teach({
  /** That's {who} again, all the way through. */
  allthere: (w, c, [who]) => done(w, c.who[who] ?? who),
  /** A bolt, on the outside. */
  barred: (w, c, [who]) => void (w.flags[`barred:${c.who[who] ?? who}`] = 1),
});
