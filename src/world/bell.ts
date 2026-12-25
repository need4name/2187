// A bad night at home with some of you still out in it (bible 8.6). They can hear the bell if they're near enough, or
// somebody holds the button down on the radio. You say whether they run for it, and whoever makes it comes in through
// whatever's round the wall, and gets up on it.
import { dayOf, light } from "./calendar";
import { put } from "./calls";
import { clamp, inTurn } from "./dice";
import { scuffle } from "./fights";
import { mood } from "./home";
import { say, SIDE } from "./night";
import { isChild, isMachine, stat, strainOn } from "./people";
import { partyPeople } from "./places";
import { teach } from "./script";
import { together } from "./ties";
import { after, atGate, hoursTo, nameTo, turnBack, wayTo } from "./trips";
import { POSTS, type Call, type How, type Party, type Person, type Post, type Siege, type World } from "./types";
import { called, clock } from "./words";

/** How far a bell carries, in map units: half a mile, on a night when nobody else is making any noise. */
const CARRIES = 1500;
/** How much quicker it is to run, with nobody looking where they're putting their feet. */
export const RUN = 1.7;

/** How far they've got to come. Somebody being walked street by street is wherever their own feet have got them. */
export function toCome(w: World, g: Party): number {
  const way = wayTo(w, g.to), u = clamp((w.t - g.since) / Math.max(0.05, g.far), 0, 1);
  if (g.street) return clamp(g.walked ?? (w.t - g.left) * 500, 40, way * 2);
  return g.state === "there" ? way : g.state === "out" ? way * u : way * (g.turned ?? 1) * (1 - u);
}
/** The thinnest bit of whatever's round the wall, and how many of them that still is. */
function thinnest(s: Siege, later = 0): { at: Post; n: number } {
  const many = (p: Post) => s.on[p] + s.bigs.filter((b) => b.at === p).length * 4 + (p === s.from ? 0.2 : 0.06) * s.coming * (1 + later);
  const at = POSTS.reduce((a, b) => (many(b) < many(a) ? b : a)), up = Object.values(s.guards).filter((p) => p === at).length + s.mates[at] * 0.5;
  return { at, n: Math.max(0, Math.round(many(at) - up * 1.2)) };
}
const mind = (w: World, l: Person[]) => l.reduce((n, p) => n + Math.max(0.4, (stat(w, p, "strength") + stat(w, p, "nerve") + stat(w, p, "speed")) / 15), 0);

/** It's started. Whoever's out and knows about it wants to know what you want. */
export function bell(w: World) {
  const s = w.siege;
  if (!s || s.done || s.who !== "dead" || !w.calls.some((c) => c.what === "bad_night")) return;
  let asked = 0;
  const out = w.parties.filter((g) => partyPeople(w, g).length && !w.calls.some((c) => c.who.party === g.id)).map((g) => ({ g, far: toCome(w, g) })).sort((a, b) => a.far - b.far);
  for (const { g, far } of out) {
    const people = partyPeople(w, g), hears = far <= CARRIES;
    if (!hears && !w.radio) continue;
    if (g.trouble === "home") comeIn(w, g, "as usual");
    if (g.trouble !== "call" || asked > 1) continue;
    const quick = hoursTo(w, far, people, "for everything") / RUN, slow = hoursTo(w, far, people, "quietly"), n = thinnest(s, quick).n;
    w.flags.bell = Number(quick < 2 && mind(w, people) > n * 0.45); // whether it's a sensible thing to do
    if (put(w, hears ? "bell" : "bell_radio", { party: g.id, where: `{a}, ${g.state === "back" ? "on the way home" : g.state === "there" && g.to.kind !== "spot" ? `at ${nameTo(w, g.to)}` : "on the road"}`, who: { a: people[0].id, by: clock(w.t + quick), later: clock(w.t + slow) } })) asked++;
  }
}
function comeIn(w: World, g: Party, how: How, fast = 1) {
  const far = toCome(w, g);
  turnBack(w, g);
  delete g.holds;
  g.how = how;
  g.rush = fast > 1;
  g.turned = clamp(far / wayTo(w, g.to), 0.02, 1);
  g.since = w.t;
  g.far = Math.max(0.05, hoursTo(w, far, partyPeople(w, g), how) / fast);
  g.due = w.t + g.far;
  g.orders = "home";
}
const of = (w: World, c: Call) => w.parties.find((g) => g.id === c.who.party);
teach({
  rush: (w, c) => {
    const g = of(w, c);
    if (g) comeIn(w, g, "for everything", RUN);
  },
  comein: (w, c) => {
    const g = of(w, c);
    if (g) comeIn(w, g, "quietly");
  },
  sitout: (w, c) => {
    const g = of(w, c);
    if (!g) return;
    g.holds = (dayOf(w.t) + 1) * 24 + light(dayOf(w.t) + 1).dawn;
    for (const p of partyPeople(w, g)) strainOn(p, 4);
  },
});

/** The last bit: there's a crowd round the wall, and they're on the wrong side of it. False when nobody got through. */
atGate.go = (w, g) => {
  const s = w.siege;
  if (!s || s.done || s.who !== "dead") return true;
  // running, they bring a few along with them; quietly, they lie in somebody's hedge till there's a gap
  const { at, n: about } = thinnest(s), n = Math.round(about * (g.rush ? 1.25 : g.how === "quietly" ? 0.4 : 1)), were = partyPeople(w, g);
  if (n > 1) {
    const f = scuffle(w, were, n, { run: true, most: 7 });
    after(w, g, f);
    s.on[at] = Math.max(0, s.on[at] - f.killed);
  }
  const left = partyPeople(w, g), up = left.filter((p) => !isChild(w, p) && !isMachine(p) && p.hurt < 60), short = were.length - left.length;
  if (!left.length) {
    w.parties.splice(w.parties.indexOf(g), 1);
    say(w, s, `${called(were)} got as far as the ladder.`, true);
    return false;
  }
  for (const p of up) s.guards[p.id] = at;
  if (s.first < 16) return true; // an ordinary night: nobody makes a song about it
  const who = called(left), are = left.length > 1 ? "are" : "is";
  say(w, s, short ? `${who} ${are} in, ${SIDE[at]}. ${called(were.filter((p) => p.dead))} ${short > 1 ? "aren't" : "isn't"}.` : inTurn(w, "came:in", CAME).replaceAll("{who}", who).replaceAll("{are}", are).replaceAll("{side}", SIDE[at]), !!short);
  if (g.rush && !short) mood(w, "They came back for us", 4);
  together(w, [...up, ...Object.keys(s.guards).map((id) => w.people[id]).filter((p) => p && !p.dead && !up.includes(p))].slice(0, 6), 4, 1);
  return true;
};
const CAME = ["{who} {are} in, {side}, and straight up on the wall.", "{who} came up the ladder {side} with something still holding on to it.", "{who} {are} back. In over the top, {side}. Nobody asked what they'd brought."];
