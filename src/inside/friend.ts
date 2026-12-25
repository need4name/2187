// Somebody else's person, in there with you (bible 8.5). You ask them for something, and they do it the way they'd do
// it: the greedy ones sweep up with both arms, the jumpy ones are over the wall at the first groan, the loyal ones
// won't go till you have, and one or two of them can't be left alone with a key. Nobody tells them each step.
import { dice } from "../world/dice";
import type { World } from "../world/types";
import { doorIs, gridOf, sides, straight, between, OPEN } from "./floor";
import { toReach } from "./offers";
import { filling, here, I, leaveBy, mine, outdoors, personOf, roomIn, spread, standing, wayTo } from "./rules";
import type { Inside, Mate, Pile } from "./types";

/** The tile you'd stand on to watch the way in: just inside it, and not in it. */
export function byTheDoor(i: Inside, from: number): number | null {
  const g = gridOf(i), ways = i.doors.flatMap((d) => (outdoors(i, d.a) !== outdoors(i, d.b) ? [outdoors(i, d.a) ? d.b : d.a] : [])).filter((t) => !g.solid[t]).sort((a, b) => straight(i.w, from, a) - straight(i.w, from, b));
  for (const t of ways) {
    const beside = sides(g, t).filter((s) => between(g, t, s) === OPEN && !g.solid[s] && !outdoors(i, s) && !i.doors.some((d) => d.a === s || d.b === s));
    if (wayTo(i, from, t)) return beside.sort((a, b) => straight(i.w, from, a) - straight(i.w, from, b))[0] ?? t;
  }
  return null;
}
const goTo = (i: Inside, m: Mate, to: number | null | undefined, pace: Mate["pace"] = "creep") => {
  const way = to == null || to === m.at ? null : wayTo(i, m.at, to);
  if (!way?.length) return false;
  m.way = way;
  m.job = null;
  m.pace = pace;
  return true;
};
/** Off, and not saying so. False if there's no way out of there. */
const away = (i: Inside, m: Mate, how: NonNullable<Mate["off"]>) => {
  const was = { way: m.way, job: m.job, pace: m.pace };
  Object.assign(m, { way: [], job: null, pace: how === "bolts" ? "run" : "creep" });
  if (outdoors(i, m.at)) m.out = true;
  else if (!leaveBy(i, m)) return void Object.assign(m, was);
  m.off = how;
  if (how === "bolts") i.beats.push({ is: "bolts", who: m.who, at: m.at });
};

export function friendGoes(w: World, i: Inside, m: Mate) {
  const p = personOf(w, m), like = p.nature, r = dice(w), yours = mine(i), after = standing(i).filter((o) => o.is === 3 && straight(i.w, o.at, m.at) < 8);
  if (m.off) {
    // on their way out, and not looking round
    if (outdoors(i, m.at)) m.out = true;
    else if (!m.way.length && !leaveBy(i, m)) m.off = undefined;
    return;
  }
  if (!m.machine) {
    if (like.brave < 0 && (after.length > 1 || i.spotted.length || (after.length && p.hurt > 25)) && r.chance(0.3 * -like.brave)) away(i, m, "bolts");
    // some people can't be left alone with something small
    if ((like.honest < 0 || like.loyal < 0) && m.bag.keys.length + m.bag.implants.length > 0 && !m.off && !after.length && r.chance(0.12)) away(i, m, "slips");
    if (m.off) return;
  }
  if (i.going || !here(i).some((q) => !q.friend && !outdoors(i, q.at))) {
    // everybody out: and there's a kind of person who stands at the door till everybody is
    const last = i.going && like.loyal > 0 && yours.some((q) => !outdoors(i, q.at)), post = last ? byTheDoor(i, m.at) : null;
    if (last && post !== null) {
      if (m.at === post) m.job = { do: "watch", on: post, turns: 1 };
      else if (!m.way.length) goTo(i, m, post, "walk");
      return;
    }
    if (i.going) {
      m.pace = yours[0]?.pace ?? "walk";
      if (m.job) m.job = null;
      if (outdoors(i, m.at)) m.out = true;
      else if (!m.way.length) leaveBy(i, m);
      return;
    }
  }
  if (m.way.length || (m.job && m.job.do !== "watch")) return;
  // something's after somebody, and it's close: most of them go and help
  if (!m.machine && after.length && like.brave >= 0 && m.friend !== "noise") {
    const o = after.slice().sort((a, b) => straight(i.w, a.at, m.at) - straight(i.w, b.at, m.at))[0], way = toReach(i, m, o.at);
    if (way && way.length < 6) {
      m.way = way;
      m.pace = "walk";
      m.job = { do: "strike", on: o.id, turns: 1 };
      return;
    }
  }
  if (m.friend === "noise") return makeNoise(w, i, m);
  if (m.friend === "door") {
    const post = m.job?.do === "watch" && !outdoors(i, m.at) ? m.job.on : byTheDoor(i, m.at);
    if (post === null || post === m.at) m.job = { do: "watch", on: m.at, turns: 1 };
    else if (!goTo(i, m, post)) m.job = { do: "watch", on: m.at, turns: 1 };
    return;
  }
  m.job = null;
  // "I only want to see what's in there"
  if (like.patient < 0 && !m.machine && r.chance(0.012 * -like.patient)) {
    const on = i.doors.findIndex((d) => !doorIs(d) && !d.lock && d.kind !== "gap" && straight(i.w, d.a, m.at) < 5 && !outdoors(i, d.a) && !outdoors(i, d.b)), d = i.doors[on];
    if (d && (m.at === d.a || goTo(i, m, d.a, "walk"))) {
      m.job = { do: "open", on, turns: 1 };
      i.beats.push({ is: "curious", who: m.who, at: m.at });
      return;
    }
  }
  // a hand with whatever there is, near any of yours: and then along behind them
  const busy = new Set(i.mates.filter((q) => q !== m && (q.job?.do === "fill" || q.job?.do === "grab")).map((q) => q.job!.on)), near = (t: number) => Math.min(...yours.map((q) => straight(i.w, q.at, t)));
  const what = i.piles.map((q, k) => ({ q, k })).filter(({ q, k }) => q.much > 0 && i.seen[q.at] && !busy.has(k) && near(q.at) < 6 && (single(q) ? like.honest < 0 || like.loyal < 0 : roomIn(w, m) >= 1)).sort((a, b) => Number(single(b.q)) - Number(single(a.q)) || straight(i.w, a.q.at, m.at) - straight(i.w, b.q.at, m.at));
  for (const { q, k } of what.slice(0, 4)) {
    const way = toReach(i, m, q.at);
    if (!way || way.length > 12) continue;
    const how = !single(q) && like.generous < 0 && like.patient <= 0 ? "grab" : "fill", f = filling(w, m, q, how);
    if (f.much < 1) continue;
    m.way = way;
    m.pace = "creep";
    m.job = { do: how, on: k, turns: f.turns };
    return;
  }
  const lead = yours.slice().sort((a, b) => straight(i.w, a.at, m.at) - straight(i.w, b.at, m.at))[0];
  if (lead && !outdoors(i, lead.at) && (straight(i.w, lead.at, m.at) > 3 || i.room[lead.at] !== i.room[m.at])) goTo(i, m, spread(i, [m], lead.way.length ? lead.way[Math.min(1, lead.way.length - 1)] : lead.at).get(m.who), lead.pace);
}
const single = (q: Pile) => !!(q.key || q.implant || q.paper);

/** Out the front, shouting. Whatever comes, they walk it off down the road and come back without it. */
function makeNoise(w: World, i: Inside, m: Mate) {
  if (!outdoors(i, m.at) || i.room[m.at] !== 0) {
    const street = i.room.flatMap((q, t) => (q === 0 ? [t] : [])).map((t) => ({ t, way: wayTo(i, m.at, t) })).filter((q) => q.way).sort((a, b) => a.way!.length - b.way!.length)[0];
    if (!street) m.friend = "with";
    else {
      m.way = street.way!;
      m.pace = "walk";
    }
    return;
  }
  const come = standing(i).filter((o) => o.is >= 2 && straight(i.w, o.at, m.at) < 4.5 && (outdoors(i, o.at) || o.kind === "guard"));
  if (come.length || (m.shouts ?? 0) >= 3) {
    const them = come.filter((o) => o.kind !== "guard"), ids = new Set(them.map((o) => o.id));
    i.others = i.others.filter((o) => !ids.has(o.id));
    i.led = (i.led ?? 0) + them.length;
    if (them.length) i.beats.push({ is: "leads", who: m.who, at: m.at, n: them.length });
    m.away = them.length ? I.leads : 2;
    m.friend = "with";
    m.shouts = 0;
    m.job = null;
    return;
  }
  m.job = { do: "shout", on: m.at, turns: 2 };
}
