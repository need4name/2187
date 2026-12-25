// What comes of winning (bible 10.4 and 10.5). Somebody you've finished isn't always finished. They eat at your table and
// unbolt your gate; they turn up on somebody else's wall with a drawing of yours; they come back months later with a new
// sign. The ones the dead finish come back sooner than that. And when you're too big for anybody's liking, the ones who
// don't like it find each other.
import { put } from "./calls";
import { because, likeOf, war } from "./camps";
import { clamp, dice } from "./dice";
import { mood, noStores } from "./home";
import { keysOf, takeKey } from "./keys";
import { tell } from "./lives";
import { hands, onWall, steal } from "./night";
import { heads, makeImplant, makePerson, stat, strainOn } from "./people";
import { teach } from "./script";
import type { Camp, World } from "./types";
import { amounts, cap } from "./words";

const DAY = 24;
/** How often a white flag's only a piece of cloth. */
const TRICK: Record<string, number> = { gang: 0.6, guards: 0.42, holdouts: 0.38, boats: 0.2, believers: 0.12 };
/** How long two of them would keep it up between them. */
export const BANDED = 45 * DAY;

/** Whoever's left with the least time for you, out of the ones there's still something to be left of. */
const worst = (w: World, not = ""): Camp | undefined => Object.values(w.camps).filter((c) => c.id !== not && !c.gone && c.met === 2 && c.temper !== "machines" && likeOf(w, c.id) < 8).sort((a, b) => likeOf(w, a.id) - likeOf(w, b.id))[0];

/** Each morning: is anybody getting their own back? One thing at a time, and nobody keeps it up for ever. */
export function daysGrudges(w: World) {
  for (const c of Object.values(w.camps)) {
    if (w.calls.length) return;
    if (c.gone && w.flags[`grudge:${c.id}`] != null) gettingBack(w, c);
    else if (!c.gone && c.last.kneels != null) kneeling(w, c);
  }
  if (!w.calls.length) banding(w);
  if (!w.calls.length) bowing(w);
}

/** Somebody you finished with your own hands. */
function gettingBack(w: World, c: Camp) {
  const r = dice(w), days = (w.t - w.flags[`grudge:${c.id}`]) / DAY, goes = w.flags[`goes:${c.id}`] ?? 0, last = w.last[`goes:${c.id}`] ?? -1e9;
  if (days < 7 || goes >= 4 || w.t - last < 8 * DAY || !r.chance(0.07)) return;
  const inside = Math.min(w.flags[`among:${c.id}`] ?? 0, w.home.settlers), them = w.flags[`joined:${c.id}`] ? undefined : worst(w, c.id), s = w.home.stores;
  const can: [string, number][] = [["kettle", 1], ["gate_open", inside > 0 ? 3 : 0], ["stores_fire", inside > 0 ? 2 : days < 60 ? 0.7 : 0], ["they_joined", them ? 1.5 : 0], ["came_back", days > 40 ? 2.4 : 0]];
  const id = r.weighted(can.map((x) => x[0]), can.map((x) => x[1]));
  let asked = null;
  if (id === "stores_fire") {
    const lost = { food: Math.floor(s.food * 0.16), timber: Math.floor(s.timber * 0.2) };
    s.food -= lost.food;
    s.timber -= lost.timber;
    asked = put(w, id, { camp: c.id, who: { what: amounts(lost) || "a shelf" } });
  } else if (id === "they_joined" && them) {
    w.flags[`joined:${c.id}`] = w.t;
    w.flags[`knowsus:${them.id}`] = w.t;
    them.people += r.int(3, 6);
    because(w, them.id, "What they've been told about you", -13, 0.05);
    asked = put(w, id, { camp: them.id, who: { was: c.id } });
  } else if (id === "came_back") {
    comeBack(w, c);
    asked = put(w, id, { camp: c.id, who: { b: c.leader, n: String(c.people) } });
  } else asked = put(w, id, { camp: c.id });
  if (!asked) return;
  w.flags[`goes:${c.id}`] = goes + 1;
  w.last[`goes:${c.id}`] = w.t;
}
/** The same people, fewer of them, and a new sign. */
export function comeBack(w: World, c: Camp) {
  const r = dice(w), left = c.seconds.map((id) => w.people[id]).filter((p) => p && !p.dead && p.camp !== "home"), lead = left[0] ?? makePerson(w, { camp: c.id, good: 1 }), n = 8 + r.int(0, 6);
  lead.camp = c.id;
  Object.assign(c, {
    name: `the New ${c.name.replace(/^the (New )?/i, "")}`, gone: null, met: 2, since: w.t, people: n, leader: lead.id, seconds: [left[1]?.id ?? makePerson(w, { camp: c.id }).id], wall: 34, war: null, pacts: [], owes: 0, uncovered: [], idea: null, last: {},
    feud: {}, stores: { ...noStores(), food: n * 5, water: n * 5, timber: 12, medicine: 3, parts: 3 }, reasons: [{ why: "What you did to us", worth: -38, fades: 0.03 }],
  } satisfies Partial<Camp>);
  forgive(w, c.id);
}
const forgive = (w: World, id: string) => {
  for (const k of ["grudge", "among", "goes"]) delete w.flags[`${k}:${id}`];
};

/** Somebody who sends you a share every week, and counts it. */
function kneeling(w: World, c: Camp) {
  const r = dice(w);
  if (w.t - c.last.kneels < 10 * DAY || w.t - (c.last.short ?? -1e9) < 20 * DAY || !r.chance(0.07)) return;
  c.last.short = w.t;
  put(w, likeOf(w, c.id) < -4 && c.people >= 9 && r.chance(0.55) ? "kneel_cart" : "kneel_short", { camp: c.id });
}

/** Two of the ones who don't like you have been talking. */
function banding(w: World) {
  const r = dice(w), ended = Object.keys(w.flags).some((k) => k.startsWith("grudge:"));
  if (w.t - (w.last.banded ?? -1e9) < 50 * DAY || !r.chance((ended ? 0.022 : 0) + (w.name.hard > 30 ? 0.012 : 0) + (heads(w) > 34 ? 0.007 : 0))) return;
  const l = Object.values(w.camps).filter((c) => !c.gone && c.met === 2 && c.temper !== "machines" && c.last.kneels == null && likeOf(w, c.id) < -5 && !c.pacts.some((p) => p.kind !== "trade"));
  const pairs = l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b] as const)).filter(([a, b]) => a.feud[b.id] == null).sort((x, y) => (y[0].towards[y[1].id] ?? 0) - (x[0].towards[x[1].id] ?? 0));
  if (!pairs.length) return;
  // it's the one who minds you least who might be talked round
  const [a, b] = likeOf(w, pairs[0][0].id) >= likeOf(w, pairs[0][1].id) ? pairs[0] : [pairs[0][1], pairs[0][0]];
  if (!put(w, "banded", { camp: a.id, who: { them: b.id } })) return;
  w.last.banded = w.t;
  w.flags[`band:${a.id}`] = w.flags[`band:${b.id}`] = w.t;
  a.towards[b.id] = Math.max(a.towards[b.id] ?? 0, 28);
  b.towards[a.id] = Math.max(b.towards[a.id] ?? 0, 28);
}
/** And somebody who's heard what you do would sooner you didn't do it to them. */
function bowing(w: World) {
  const r = dice(w);
  if (w.name.hard < 34 || w.t - (w.last.submits ?? -1e9) < 60 * DAY || !r.chance(0.014)) return;
  const c = Object.values(w.camps).filter((x) => !x.gone && x.met === 2 && x.temper !== "machines" && x.temper !== "guards" && x.last.kneels == null && x.war == null && x.people < heads(w) && likeOf(w, x.id) < 14).sort((a, b) => a.people - b.people)[0];
  if (c) put(w, "submits", { camp: c.id });
}

/** Not long before dark, and there's one at the wall in a coat somebody knows. */
export function evening(w: World) {
  const r = dice(w);
  if (w.calls.length || w.siege || w.below.phase === 4) return;
  for (const c of Object.values(w.camps)) {
    const fell = w.flags[`fell:${c.id}`], lead = w.people[c.leader];
    if (fell == null) continue;
    if (!c.gone || !lead || lead.dead || w.t - fell > 26 * DAY) {
      delete w.flags[`fell:${c.id}`];
      continue;
    }
    if (w.t - fell < 2 * DAY || !r.chance(0.2)) continue;
    put(w, "fallen_leader", { camp: c.id, who: { b: lead.id } });
    return;
  }
}

const them = (w: World, c: { camp: string | null }) => w.camps[c.camp ?? ""];
teach({
  /** One of the ones who came in from {camp}, with the bolt still in their hand. */
  catchone: (w, c) => void put(w, "one_of_them", { camp: c.camp }),
  /** Nobody else in here is going to try it. */
  settled: (w, c) => void delete w.flags[`among:${c.camp}`],
  /** That's the end of it, for all of them. */
  forgiven: (w, c) => forgive(w, c.camp!),
  /** Nothing's where they drew it. */
  moved: (w, c) => void delete w.flags[`knowsus:${c.camp}`],
  /** They don't owe you a cart any more. */
  letoff: (w, c) => void delete them(w, c).last.kneels,
  kneels: (w, c) => {
    const k = them(w, c);
    k.last.kneels = w.t;
    k.war = null;
    k.pacts = [{ kind: "peace", since: w.t }, { kind: "trade", since: w.t }];
    because(w, k.id, "They do as they're told", 12, 0.35);
  },
  /** Whoever was at the gate's inside it now, and so are the ones behind them. */
  overrun: (w, c) => {
    const k = them(w, c), r = dice(w), took = steal(w, k.id, 0.22), l = onWall(w).length ? onWall(w) : hands(w);
    for (const p of new Set(l.length ? [r.pick(l), r.pick(l)] : [])) {
      p.hurt = clamp(p.hurt + 14 + r.int(0, 16), 0, 90);
      strainOn(p, 8);
    }
    mood(w, `Opening the gate to ${k.name}`, -8);
    if (k.war == null) war(w, k.id);
    tell(w, "camp", `They weren't on their own. ${cap(k.name)} took ${took || "whatever was nearest"}, and went out the way they came in.`);
  },
  /** Is it only a piece of cloth? And has anybody noticed? */
  whiteflag: (w, c) => {
    const r = dice(w), trick = r.chance(TRICK[them(w, c).temper] ?? 0), eyes = Math.max(0, ...(onWall(w).length ? onWall(w) : hands(w)).map((p) => stat(w, p, "senses")));
    w.flags.trick = Number(trick);
    w.flags.sawtrick = Number(trick && r.chance(clamp((eyes - 3) * 0.17, 0, 0.95)));
  },
  /** ...and the other one of them as well. */
  soothe: (w, c) => {
    if (w.camps[c.who.them]) because(w, c.who.them, "You sent a cart", 13);
    w.camps[c.who.them] && (w.camps[c.who.them].stores.food += 6);
    if (w.camps[c.camp!]) w.camps[c.camp!].stores.food += 6;
  },
  /** They've stopped having their tea together. */
  unband: (w, c) => {
    const other = c.who.them;
    for (const id of [c.camp!, other]) delete w.flags[`band:${id}`];
    if (w.camps[other]) for (const [a, b] of [[c.camp!, other], [other, c.camp!]]) w.camps[a].towards[b] = clamp((w.camps[a].towards[b] ?? 0) - 45, -100, 100);
  },
  /** {b} is laid down for good, and whatever was in the good coat's yours. */
  laid: (w, c, [who]) => {
    const k = them(w, c), p = w.people[c.who[who] ?? ""], r = dice(w), key = keysOf(k)[0], s = w.home.stores;
    if (!p) return;
    p.dead = { at: w.t, how: "outside" };
    delete w.flags[`fell:${k.id}`];
    let found = "";
    if (key) {
      takeKey(w, k, key.id);
      w.home.keys.push(key);
      found = `There was a key round ${p.name}'s neck.`;
    } else if (r.chance(0.5)) {
      w.home.implants.push(makeImplant(r, r.pick(["ears", "eyes", "grip"]), 2, "taken"));
      found = `${p.name} had metal in. Good metal. It's in the tin.`;
    } else {
      s.papers += 1;
      s.medicine += 2;
      found = `There were two lots of medicine in the pocket, and a letter. It's addressed to us.`;
    }
    for (const o of Object.values(w.camps)) if (!o.gone && o.met === 2 && (o.towards[k.id] ?? 0) > 10) because(w, o.id, `You saw to ${p.name}`, 8);
    tell(w, "camp", `That was ${p.name}. ${found}`, c.from);
  },
});
