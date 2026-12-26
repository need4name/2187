// Voices from further off: who there is on the radio at night, what they've had to say for themselves, and which of them
// have stopped. They're heard at home, on the nights it carries, by whoever's sat up with it. The words are scrambled in
// the data: they get about, and so does whatever's behind it all.
import kept from "../content/world/far.json";
import { dayOf, weatherOf, type Sky } from "./calendar";
import { put } from "./calls";
import { dice, inTurn } from "./dice";
import { mood } from "./home";
import { tell } from "./lives";
import { able, abed, athome, isChild } from "./people";
import { unshut } from "./shut";
import type { Person, World } from "./types";
import { cap } from "./words";

export interface Voice {
  id: string;
  called: string;
  says: { says: string; from?: number }[]; // in the order they're heard; `from`: not till things have got that far
  still: string[]; // the odd night, when there's nothing new
  stops?: number;
  stop?: string;
  back?: string; // if there's anybody left at the end of it
}
const text = unshut<{ voices: Voice[]; coming: Record<string, string[]> }>(kept.shut);
export const VOICES = text.voices;
export const VOICE: Record<string, Voice> = Object.fromEntries(VOICES.map((v) => [v.id, v]));
export const HARU = "Haruka, in Hachioji";

/** How well it carries: best on a clear cold night, and hardly at all with a storm on top of you. */
const CARRIES: Record<Sky, number> = { clear: 0.4, cloud: 0.34, scorch: 0.3, rain: 0.2, storm: 0.05, frost: 0.48, snow: 0.24, dust: 0.08 };
/** The way it's written on the page about the radio, under their name. */
export const plainly = (v: Voice, says: string) => cap(says.replace(/^\{Name\}[.,] /, "").replace("{Name}", cap(v.called)).replace("{name}", v.called));
const linked = (v: Voice, says: string) => says.replace("{Name}", `[${cap(v.called)}|open:far]`).replace("{name}", `[${v.called}|open:far]`);
/** Whoever's sat up with it: somebody who understands the thing, or who couldn't sleep anyway. */
function sitsUp(w: World): Person | null {
  const l = athome(w).filter((p) => !isChild(w, p) && !abed(p)), others = l.filter((p) => p.id !== w.leader), r = dice(w), of = others.length ? others : l;
  return of.length ? of.map((p) => ({ p, n: able(w, p, "wits", "machines") + p.strain * 0.05 + (p.job === "watch" ? 2 : 0) + r.next() * 5 })).sort((a, b) => b.n - a.n)[0].p : null;
}
function hear(w: World, v: Voice, says: string, who: Person, o: { stopped?: boolean; back?: boolean; still?: boolean } = {}) {
  const far = (w.far ??= {}), f = (far[v.id] ??= { n: 0, t: w.t, says: "" });
  Object.assign(f, { t: w.t, says: plainly(v, says) });
  if (o.stopped) f.stopped = w.t;
  else if (o.back) (delete f.stopped, (f.back = true));
  else if (!o.still) f.n++;
  tell(w, o.stopped ? "story" : o.still ? "home" : "life", linked(v, says), who.id);
}

/** She's the one who asks things. Which bit of it's next, if it's time. */
function haru(w: World): string | null {
  const s = w.flags.haru ?? 0, days = (id: string) => (w.last[id] == null ? -1 : (w.t - w.last[id]) / 24);
  if (w.last.haru_1 == null) return Object.keys(w.far ?? {}).length > 1 ? "haru_1" : null;
  const next: Record<number, [string, string, number]> = {
    1: ["haru_1", "haru_2", 5], 2: ["haru_2", w.flags.harudown ? "haru_3" : "haru_3b", 6], 3: [w.flags.harudown && w.last.haru_3b == null ? "haru_3" : "haru_3b", "haru_4", 9], 4: ["haru_4", "haru_5", 11], 9: ["haru_3b", "haru_gone", 7],
  };
  const x = next[s];
  return x && days(x[0]) >= x[2] ? x[1] : null;
}
const AWAY = ["", "tomorrow", "the day after tomorrow", "in three days or so"];
/** The people out at sea see the weather before anybody. */
function coming(w: World, who: Person) {
  const wind = w.far?.wind, day = dayOf(w.t);
  if (!wind || wind.stopped || w.t - (w.last.coming ?? -999) < 24 * 8) return;
  for (const n of [2, 3, 1]) {
    const { sky } = weatherOf(w, day + n);
    if (!(sky in text.coming) || [0, 1, 2].slice(0, n).some((k) => weatherOf(w, day + k).sky === sky)) continue;
    w.last.coming = w.t;
    const v = VOICE.wind, says = inTurn(w, `coming_${sky}`, text.coming[sky]).replace("{When}", cap(AWAY[n])).replace("{when}", AWAY[n]);
    tell(w, "home", linked(v, says), who.id);
    return;
  }
}

/** First thing in the morning: what came over the radio in the night, if anything did. */
export function daysFar(w: World) {
  if (!w.radio || w.home.stores.charge <= 0 || w.over) return;
  const who = sitsUp(w), r = dice(w), far = w.far ?? {}, ph = w.below.phase;
  if (!who) return;
  coming(w, who);
  const last = Math.max(-99, ...Object.values(far).map((f) => f.t));
  if (!r.chance(Object.keys(far).length ? CARRIES[weatherOf(w, dayOf(w.t) - 1).sky] * (w.t - last < 40 ? 0.35 : 1) : 0.6)) return;
  if (w.flags.ended) {
    const l = VOICES.filter((v) => v.back && far[v.id] && !far[v.id].back);
    if (!l.length) return;
    const v = r.pick(l);
    hear(w, v, v.back!, who, { back: true });
    return mood(w, "Somebody on the radio again", 6);
  }
  const over = VOICES.filter((v) => v.stops !== undefined && v.stops <= ph && far[v.id] && !far[v.id].stopped);
  if (over.length && r.chance(0.6)) {
    const v = r.pick(over);
    hear(w, v, v.stop!, who, { stopped: true });
    return mood(w, "Another one gone quiet", -4);
  }
  const girl = w.calls.length || w.siege ? null : haru(w);
  if (girl && r.chance(0.7)) {
    const c = put(w, girl, { who: { a: who.id } });
    if (c) return void ((w.far ??= {}).haru = { n: (far.haru?.n ?? 0) + 1, t: w.t, says: c.says, ...(girl === "haru_gone" ? { stopped: w.t } : {}) });
  }
  // whoever's got something new to say, and hasn't been on for longest
  const l = VOICES.filter((v) => !far[v.id]?.stopped && !(v.stops !== undefined && v.stops <= ph)).flatMap((v): { v: Voice; next: Voice["says"][number] | null }[] => {
    const f = far[v.id], next = v.says[f?.n ?? 0], quiet = f ? (w.t - f.t) / 24 : 999;
    return next && (next.from ?? 0) <= ph ? (quiet > 9 ? [{ v, next }] : []) : quiet > 16 ? [{ v, next: null }] : [];
  });
  if (!l.length) return;
  const { v, next } = Object.keys(far).length ? r.pick(l) : l[0];
  if (!next) return hear(w, v, inTurn(w, `still_${v.id}`, v.still), who, { still: true });
  hear(w, v, next.says, who);
  mood(w, "Somebody else on the radio", 3);
}
