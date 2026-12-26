// Walking with one of your groups (bible 4.2, 8.2, 14.2). The streets keep their own rules (src/street): people on a
// string, how far a step carries, what the dead make of it. This keeps one group going by them and joins it to the rest
// of the world: which group it is, where they're bound, whose doors they pass, and what happens when they're caught.
import { chased, choices, foretell, inSight, lineAhead, near, whoHears, worse, type Fate, type Hearers } from "../street/plan";
import { keepClear } from "../street/clear";
import { atHome, lookout, type Home } from "../street/home";
import { extend, lengthOf, nearestOn, payOut, upTo } from "../street/lines";
import { R, type Pace } from "../street/rules";
import { ears, hearsAt, step, worth, type Dead, type Going, type Happened, type Kind, type Nest, type Person, type Street } from "../street/street";
import { beckon, clatter, comesAlone, trickFor, type Trick } from "../street/tricks";
import { inWords, roughly, say, type Said, type Line } from "../street/words";
import type { Tag } from "../street/plan";
import { alongRoute, findRoute, locate, type Off } from "../walk/nav";
import { makeWalk, pointAlong } from "../walk/walker";
import { dayOf, isDark, outIn, sunOn } from "../world/calendar";
import { RUN } from "../world/bell";
import { put } from "../world/calls";
import seen from "../content/street/seen.json";
import { IMPLANTS, KINDS, LOTS, PLACE, PLACES } from "../world/content";
import { wears } from "../world/fights";
import { offOne } from "../world/metal";
import { isMachine, learn } from "../world/people";
import { clamp, dice, inTurn } from "../world/dice";
import { strikeOdds } from "../inside/rules";
import type { Other } from "../inside/types";
import { partyPeople, quiet as quietness } from "../world/places";
import { cap } from "../world/words";
import { streetAt } from "../world/streets";
import { arrive, hoursTo, roadOdds, standAt } from "../world/trips";
import type { For, P, Party, World } from "../world/types";
import type { Crowd } from "./crowd";
import type { Town } from "./town";
import { cutAt, placeAt } from "./tracks";

const SEEN = seen as unknown as Record<string, string[]>;
/** what the one in front says about whoever's up ahead */
const AHEAD = new Set<Said["line"]>(["ahead", "sleeping", "big", "quick", "sunned", "walker", "burner", "hunter"]);
const STILL_SO = new Set<Said["line"]>(["asleep", "stirring", "woken", "close", "heard", "woke", "worse", "still"]);
const WALKS = 640; // how far they get in an hour
const BARELY = 40; // no longer than this, and it's the same road, only wider of them
const UP_TO_IT = 0.55; // how likely it has to be before anybody'd suggest it
const STRAIGHTENS = 1.5, STAYS_LOW = 30, AT_THE_DOOR = 4, PASSING = 100;
const GATHER = 260, AGAIN = 100; // how far round them the dead are looked after, and how far they go before that's looked at again
const APART = 11, ROOM = 30;
/** An hour of the day, in one step of the street. */
export const STEP_HOURS = (R.tick * R.dayRuns) / 3600;

interface Order {
  /** where they're bound for */
  to: [number, number];
  /** a way they're to keep to: going home, the way they came; or another way round. Otherwise they find their own */
  along: number[] | null;
  going: Going;
  /** the ones you chose to be heard by */
  ok: { dead: number[]; nests: number[] };
  /** when chased: how the tag said it would end */
  told: Fate | null;
  /** you asked for this pace on a clear street, so they keep to it */
  insist: boolean;
  /** the step they last went quiet by themselves */
  low: number;
  /** one asleep in the way that they're creeping up on, or one coming at them that they're standing still for */
  put?: number;
  /** the step they began to stand still for it */
  since?: number;
}
/** One of the dead that won't be getting up. */
export type Down = { x: number; y: number; rags: number; left: boolean };
/** the one they crept up on wasn't as fast asleep as it looked */
const WOKE_ME = ["It was awake. I'd swear it was waiting. It's got my arm.", "It turned its head just as I swung. It's got hold of me."];
const WOKE = ["It was awake. It's got hold of {b}.", "It turned its head just as {b} swung. Now it's got {b} by the coat."];
/** the one they stood and waited for came on quicker than it looked */
const CAME_ME = ["I swung too soon. It's got my arm.", "They're quicker close to. It's got hold of me."];
const CAME = ["{b} swung too soon. It's got hold of {b}.", "They're quicker close to. It's got {b} by the coat."];
export type FootMode = "still" | "choosing" | "walking" | "waiting" | "there" | "gone";
/** What came of a step that the rest of the game has to deal with. */
export type Came = "caught" | "there" | "home" | null;

interface NestAt extends Nest {
  place: string;
}

export class Foot {
  mode: FootMode = "still";
  street: Street;
  order: Order | null = null;
  tags: Tag[] | null = null;
  best: Pace | null = null;
  /** what could be done about whoever's in the way, when no way of going on is any good */
  trick: Trick | null = null;
  /** put down since anybody last asked: where they fell */
  felled: Down[] = [];
  private woke: string | null = null;
  /** it was up already: they'd stood and waited for it */
  private waited = false;
  /** how many were in the way when they last stopped */
  private blocked = 1;
  /** where they've turned away from this time out: no use going round by there */
  private barred: Off[] = [];
  /** what somebody says about what was in the last one */
  private found: Said | null = null;
  said: Said | null = null;
  string: number[] = [];
  /** the place or gate they've been told to go to, if it's one with a name */
  bound: { kind: "place" | "camp"; id: string } | null = null;
  private sayFor = 0;
  private hush = true;
  private hushed = false;
  private steps = 0;
  private close: number[] = [];
  private nests: NestAt[] = [];
  private round: P = [-1e6, -1e6];
  private abroad = false;

  constructor(private w: World, readonly party: Party, private town: Town, private crowd: Crowd, line: number[], at: number) {
    const h = w.home;
    this.street = { people: [], dead: [], nests: [], nextId: 5e6, home: { ring: h.ring, middle: h.middle, gate: h.gate, fire: h.fire } as Home };
    party.street = true;
    this.tune(); // how dark it is, and how hot, before anybody looks about
    this.lay(line, at);
    this.room();
  }
  /** They'd never have walked right into anybody: whoever's too near when you take hold of them is a bit further off. */
  private room() {
    const s = this.street, { people } = s, off = (x: number, y: number) => Math.min(...people.map((p) => Math.hypot(p.x - x, p.y - y)));
    if (!people.length) return;
    s.dead = s.dead.flatMap((d) => {
      if (d.mood === "after" || d.mood === "down" || off(d.x, d.y) >= ROOM) return [d];
      const by = people.reduce((a, b) => (Math.hypot(b.x - d.x, b.y - d.y) < Math.hypot(a.x - d.x, a.y - d.y) ? b : a)), from = Math.atan2(d.y - by.y, d.x - by.x);
      for (let k = 0; k < 26; k++) {
        const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.42, r = ROOM + 3 + (k % 6) * 5, x = by.x + Math.cos(a) * r, y = by.y + Math.sin(a) * r;
        if (locate(this.town.theirs, x, y) >= 0 && off(x, y) >= ROOM) return [{ ...d, x, y, spot: [x, y] as [number, number], path: [], goal: null, aim: null }];
      }
      this.crowd.taken.delete(d.id);
      return [];
    });
  }
  private get nav() {
    return this.town.nav;
  }
  get lead(): Person {
    return this.street.people[0];
  }

  // ------------------------------------------------------------------------------ taking hold of them, and letting go
  /** Stand them along their route, the one in front so far along it. */
  lay(line: number[], at: number) {
    const { w, party } = this, h = w.home, people = partyPeople(w, party), back = party.state !== "out", yard = this.town.way(h.fire, h.gate), first = lengthOf(yard), whole = [...yard, ...line.slice(2)], long = lengthOf(whole), lead = first + at;
    const bunch = people.length - 1; // just out of a door, they're all stood in front of it
    const spots = people.map((_, i) => clamp(back ? Math.min(lead + i * APART, long - (bunch - i) * 4) : lead - i * APART, 0, long));
    this.street.people = people.map((p, i): Person => {
      const [x, y] = placeAt(whole, spots[i]);
      let way: number[] = [];
      if (i > 0) {
        const a = Math.min(spots[i], spots[i - 1]), b = Math.max(spots[i], spots[i - 1]), piece = cutAt(whole, b), rest: number[] = [];
        // the bit of the route between them, from this one to the one ahead
        let d = 0;
        for (let k = 0; k + 1 < piece.length; k += 2) {
          if (k) d += Math.hypot(piece[k] - piece[k - 2], piece[k + 1] - piece[k - 1]);
          if (d > a + 0.01 && d < b - 0.01) rest.push(piece[k], piece[k + 1]);
        }
        if (back) {
          const turned: number[] = [];
          for (let k = rest.length - 2; k >= 0; k -= 2) turned.push(rest[k], rest[k + 1]);
          way = [...turned, ...placeAt(whole, spots[i - 1])];
        } else way = [...rest, ...placeAt(whole, spots[i - 1])];
      }
      return { who: p.id, x, y, way, walked: i * 0.7, left: false, moving: false, ...(isMachine(p) ? { it: true } : {}) };
    });
    const last = spots[spots.length - 1] - first;
    this.string = last > 2 ? cutAt(line, last) : [];
    this.abroad = this.street.people.some((p) => !atHome(this.street.home, p.x, p.y));
    this.gather(true);
  }
  /** Put the dead back where the rest of the town's are, and let the rules have the group back. */
  letGo(): { line: number[]; at: number } {
    const { w, party } = this, lead = this.lead;
    for (const d of this.street.dead) if (d.id < 5e6) this.crowd.settle(this.crowdOf(d.id)!, d.x, d.y, d);
    this.crowd.taken.clear();
    party.street = false;
    if (!lead) return { line: [...w.home.gate, ...w.home.gate], at: 0 };
    const back = this.string.length > 2 ? extend(this.string, lead.x, lead.y) : [...w.home.gate, lead.x, lead.y], at = lengthOf(back), people = partyPeople(w, party);
    if (party.state === "out") {
      const on = this.town.way([lead.x, lead.y], party.to.at), rest = lengthOf(on), hours = hoursTo(w, rest, people, party.how), u = at / Math.max(1, at + rest);
      party.far = Math.max(0.05, hours / Math.max(0.02, 1 - u));
      party.since = w.t - u * party.far;
      return { line: [...back, ...on.slice(2)], at: 0 };
    }
    party.turned = 1;
    party.since = w.t;
    party.far = Math.max(0.05, hoursTo(w, at, people, party.how) / (party.rush ? RUN : 1));
    return { line: back, at };
  }
  private byId = new Map<number, Crowd["byDay"][number]>();
  private crowdOf = (id: number) => this.byId.get(id);
  /** Whoever's near enough to matter, now they've gone some way. */
  private gather(force = false) {
    const lead = this.lead, s = this.street;
    if (!lead || (!force && Math.hypot(lead.x - this.round[0], lead.y - this.round[1]) < AGAIN)) return;
    this.round = [lead.x, lead.y];
    const keep = s.dead.filter((d) => d.mood === "after" || d.mood === "back" || (d.x - lead.x) ** 2 + (d.y - lead.y) ** 2 < GATHER ** 2), kept = new Set(keep.map((d) => d.id));
    for (const d of s.dead) if (!kept.has(d.id)) {
      const from = this.crowdOf(d.id);
      if (from) this.crowd.settle(from, d.x, d.y, d);
      this.crowd.taken.delete(d.id);
    }
    for (const d of this.crowd.near({ x: lead.x, y: lead.y, r: GATHER })) if (!kept.has(d.id)) {
      this.byId.set(d.id, d);
      this.crowd.taken.add(d.id);
      keep.push({ ...d, path: [], goal: null, aim: null, spot: [d.x, d.y] });
    }
    // and the houses with some of them asleep inside
    for (const p of [...PLACES, ...LOTS]) {
      const at = this.w.places[p.id];
      if (!at || at.asleep <= 0 || (p.door[0] - lead.x) ** 2 + (p.door[1] - lead.y) ** 2 > GATHER ** 2 || this.nests.some((n) => n.place === p.id)) continue;
      this.nests.push({ place: p.id, id: p.id, called: `in ${p.called}`, door: [p.door[0], p.door[1]], asleep: at.asleep, known: at.known >= 2 || !!at.heard, stirring: 0 });
    }
    this.street = { ...s, dead: keep, nests: this.nests };
  }
  /** The night comes down, or lifts; and who's in the group has a say in how far they carry. */
  private tune() {
    const people = partyPeople(this.w, this.party);
    this.street.dark = isDark(this.w.t);
    const { sees, heard } = outIn(this.w, this.w.t);
    this.street.loud = clamp(1.14 - quietness(this.w, people, this.party.how) * 0.045, 0.7, 1.16) * heard;
    // some eyes don't mind the dark
    this.street.sees = sees * (this.street.dark && people.some((p) => wears(p, "eyes")) ? 1.35 : 1);
    this.street.kinds = R.kinds.many(dayOf(this.w.t), this.w.below.phase);
    this.street.sun = sunOn(this.w, this.w.t);
    if (this.street.home) this.street.home.far = lookout(sees);
  }

  // ------------------------------------------------------------------------------ choosing and going
  private hangUp() {
    this.tags = null;
    this.best = null;
    this.trick = null;
  }
  private quieten() {
    this.said = null;
    this.sayFor = 0;
  }
  private plan(to: P, along: number[] | null): Going["walk"] | null {
    const s = this.street, lead = s.people[0];
    let way: number[] | null;
    if (along) {
      const from = nearestOn(along, lead.x, lead.y);
      way = extend([lead.x, lead.y], from.x, from.y);
      let far = 0;
      for (let i = 0; i + 3 < along.length; i += 2) {
        far += Math.hypot(along[i + 2] - along[i], along[i + 3] - along[i + 1]);
        if (far > from.at) way = extend(way, along[i + 2], along[i + 3]);
      }
    } else way = findRoute(this.nav, lead.x, lead.y, to[0], to[1])?.pts ?? null;
    if (!way) return null;
    way = keepClear(this.nav, way, [
      ...near(s).filter((d) => inSight(s, d)).map((d) => ({ x: d.x, y: d.y, ears: ears(d) })),
      ...s.nests.filter((n) => n.known && n.asleep > 0 && Math.hypot(n.door[0] - lead.x, n.door[1] - lead.y) <= R.sight).map((n) => ({ x: n.door[0], y: n.door[1], ears: R.throughWalls })),
    ]);
    return makeWalk(way, alongRoute(this.nav, way).slow);
  }
  private whatNow(going: Going, said: Said | null, best: Pace | null): Said | null {
    const s = this.street, { and: _, ...plain } = said ?? { and: "" }, words = said ? (plain as Said) : null;
    if (best) return words;
    if (chased(s)) return { ...(words ?? say(s.people, "heard", { n: near(s).filter((d) => d.mood === "after").length })), and: say(s.people, "noGood").says };
    const by = whoHears(s, lineAhead(s, going), "creep").dead, n = by.length;
    if (n === 0 || (words && !AHEAD.has(words.line))) return words;
    const no = words ?? say(s.people, "blocked", { n });
    return near(s).every((d) => d.mood === "asleep" || !by.includes(d.id)) ? no : { ...no, and: say(s.people, "mightMove", { n }).says };
  }
  /** Everything stops: hang up the three tags for the way that's left. */
  private ask(said: Said | null): Came {
    this.sayFor = 0;
    if (!this.order) {
      this.mode = "still";
      this.hangUp();
      this.said = said;
      return null;
    }
    const o = this.order, walk = this.plan(o.to, o.along) ?? o.going.walk;
    o.going = walk === o.going.walk ? o.going : { ...o.going, walk, at: 0 };
    const three = choices(this.street, this.nav, o.going);
    this.mode = "choosing";
    this.tags = three.tags;
    this.best = three.best;
    this.trick = three.best || chased(this.street) ? null : this.something(o);
    if (!three.best) this.blocked = Math.max(1, whoHears(this.street, lineAhead(this.street, o.going), "creep").dead.length);
    this.said = this.whatNow(o.going, said?.line === "now" && !three.best ? null : said, three.best);
    // no need to say they might move on, when there's something to be done about them
    if (this.trick && this.said) this.said = { ...this.said, and: this.trick.is === "round" ? (this.trick.more < BARELY ? say(this.street.people, "roundIt", { n: this.blocked }) : say(this.street.people, "couldRound", { in: this.trick.by ? ` by ${this.trick.by}` : "", count: longer(this.trick.more) })).says : undefined };
    return null;
  }
  /** What they could do about whoever's in the way, if there's anybody up to it; or else go another way. */
  private something(o: Order): Trick | null {
    const t = trickFor(this.street, this.nav, o.going);
    return t && (t.is === "throw" || t.is === "round" || (this.striker(t.id)?.odds ?? 0) >= UP_TO_IT) ? t : (this.round_(o) ?? t);
  }
  /** Another road altogether, clear of everything they can see and everywhere they've already turned away from. */
  private round_(o: Order): Trick | null {
    const s = this.street, { x, y } = this.lead, loud = R.heard.creep * (s.loud ?? 1);
    const them = near(s).filter((d) => inSight(s, d)).map((d): Off => ({ x: d.x, y: d.y, r: Math.max(hearsAt(d, loud), R.bumps) + 3 }));
    const way = findRoute(this.nav, x, y, o.to[0], o.to[1], [...them, ...this.barred])?.pts, walk = way && this.plan(o.to, way);
    if (!walk) return null;
    const more = walk.total - o.going.walk.total;
    if (more > R.tricks.round || !nobody(whoHears(s, lineAhead(s, { walk, at: 0, pace: "creep" }), "creep"))) return null;
    // what it's called: whichever road most of it goes down that the straight way doesn't
    const names = new Map<string, number>(), was = o.going.walk.pts;
    for (let at = 0; at < walk.total; at += 12) {
      const [px, py] = pointAlong(walk, at), on = nearestOn(was, px, py).d > 16 ? streetAt(px, py, 30)?.name : null;
      if (on) names.set(on, (names.get(on) ?? 0) + 1);
    }
    return { is: "round", way, more: Math.max(0, more), by: [...names].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null };
  }
  private nextBit = (line: number[], ahead = R.looksAhead) => upTo(line, lengthOf(lineAhead(this.street, null)) + ahead);
  /** Set out for somewhere: straight off if they can do it without being heard, or stop and ask. */
  private setOut(to: P, along: number[] | null, insist = false) {
    this.tune();
    const walk = this.plan(to, along), s = this.street;
    if (!walk || walk.total < 0.5) return;
    const going: Going = { walk, at: 0, pace: "walk" }, order: Order = { to, along, going, ok: { dead: [], nests: [] }, told: null, insist, low: -STAYS_LOW };
    const off = (pace: Pace) => {
      this.order = { ...order, going: { ...going, pace } };
      this.mode = "walking";
      this.hangUp();
      this.quieten();
    };
    if (!insist && !chased(s)) {
      const line = lineAhead(s, going), first = this.nextBit(line), clear = (l: number[], pace: Pace) => nobody(whoHears(s, l, pace));
      if (clear(line, "walk") || (this.hush && clear(first, "walk"))) return off("walk");
      if (this.hush && clear(first, "creep")) return off("creep");
    }
    this.order = order;
    this.ask(this.said && STILL_SO.has(this.said.line) ? this.said : null);
  }

  // ------------------------------------------------------------------------------ what you tell them
  /** A touch on the map: a place, a gate, or just somewhere to stand. `ask`: choose the pace even on a clear street. */
  goTo(x: number, y: number, ask: boolean, bound: Foot["bound"] = null) {
    if (this.mode === "there") return;
    this.bound = bound;
    this.setOut(bound ? standAt({ ...bound, at: [x, y] }) : [x, y], null, ask);
  }
  /** On with what they came for, or home if that's done. */
  goOn() {
    if (this.mode === "there") return;
    const g = this.party;
    if (g.state === "back") return this.goHome();
    if (g.to.kind !== "spot") this.bound = { kind: g.to.kind, id: g.to.id };
    else this.bound = null;
    // already on the doorstep: in they go, unless something's behind them
    if (Math.hypot(this.lead.x - g.to.at[0], this.lead.y - g.to.at[1]) < AT_THE_DOOR) {
      if (!this.chased) this.mode = "walking";
    } else this.setOut(g.to.at, null);
  }
  /** Back the way they came: through the others, along the string, and in to the fire. */
  goHome() {
    const s = this.street, { home, people } = s;
    if (this.mode === "there" || !people.length) return;
    this.bound = null;
    this.party.state = "back";
    this.party.orders = "home";
    const line = [...this.string, ...lineAhead(s, null)], back: number[] = [];
    for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
    if (home) back.push(...(findRoute(this.nav, back[back.length - 2], back[back.length - 1], ...home.fire)?.pts.slice(2) ?? []));
    this.setOut([back[back.length - 2], back[back.length - 1]], back);
  }
  choose(pace: Pace) {
    if (this.mode !== "choosing" && !(this.mode === "waiting" && this.order)) return;
    const o = this.order!, going = { ...o.going, pace }, ok = whoHears(this.street, lineAhead(this.street, going), pace), told = chased(this.street) ? foretell(this.street, this.nav, going, pace).fate : null;
    this.order = { ...o, going, ok, told };
    if (!told) this.hush = pace === "creep";
    this.mode = "walking";
    this.hangUp();
    this.quieten();
  }
  /** Whoever'd be best at seeing to one that's asleep, and how it would probably go. */
  striker(id: number): { who: string; odds: number } | null {
    const d = this.street.dead.find((q) => q.id === id), l = partyPeople(this.w, this.party).map((p) => ({ who: p.id, odds: strikeOdds(this.w, p, { is: d?.mood === "asleep" ? 0 : 1, kind: d?.kind === "big" || d?.kind === "quick" ? d.kind : "" } as Other) }));
    return d && l.length ? l.sort((a, b) => b.odds - a.odds)[0] : null;
  }
  /** Do something about whoever's in the way. */
  trying(is: Trick["is"]) {
    const { trick: t, order: o, street: s } = this;
    if (!t || t.is !== is || !o || (this.mode !== "choosing" && this.mode !== "waiting")) return;
    if (t.is === "round") {
      const by = new Set(whoHears(s, lineAhead(s, o.going), "creep").dead);
      this.barred.push(...near(s).filter((d) => by.has(d.id)).map((d) => ({ x: d.x, y: d.y, r: R.heard.creep + 3 })));
      this.hush = true;
      this.said = null;
      return this.setOut(o.to, t.way);
    }
    if (t.is === "let" || t.is === "call") {
      const d = s.dead.find((q) => q.id === t.id);
      if (d && (t.is === "call" || comesAlone(s, this.nav, d))) this.street = beckon(s, t.id);
      this.tags = null;
      this.trick = null;
      this.wait();
      this.order = { ...o, put: t.id, since: this.steps };
      this.pass(say(s.people, t.is === "call" ? "called" : "stand"));
      return;
    }
    if (t.is === "put") {
      const going = { ...o.going, pace: "creep" as const };
      this.order = { ...o, going, ok: whoHears(s, lineAhead(s, going), "creep"), told: null, put: t.id };
      this.hush = true;
      this.mode = "walking";
      this.hangUp();
      this.quieten();
      return;
    }
    this.street = clatter(s, ...t.at);
    this.tags = null;
    this.trick = null;
    this.wait();
    this.pass(say(s.people, "threw", { n: t.ids.length }));
  }
  /** They're near enough. Whoever's best at it goes the last yard. */
  private strike(id: number): boolean {
    const { w } = this, d = this.street.dead.find((q) => q.id === id)!, by = this.striker(id)!, p = w.people[by.who], sure = dice(w).chance(by.odds);
    learn(p, "fighting", 0.04);
    if (!sure) {
      this.woke = by.who;
      this.waited = d.mood !== "asleep";
      this.street = { ...this.street, dead: this.street.dead.map((q) => (q === d ? { ...q, mood: "after" as const, heard: [this.lead.x, this.lead.y] as [number, number], quiet: 0, wait: 0 } : q)) };
      return false;
    }
    const c = this.crowdOf(id);
    if (c) c.inside = true;
    this.street = { ...this.street, dead: this.street.dead.filter((q) => q !== d) };
    this.felled.push({ x: d.x, y: d.y, rags: d.rags, left: d.left });
    this.search([d]);
    w.dead.town = Math.max(0, w.dead.town - 1);
    w.home.tally.killed++;
    return true;
  }
  /** Whatever they had in them that's worth carrying home. */
  private search(l: readonly Dead[]) {
    for (const d of l) {
      const i = offOne(this.w, d.kind);
      if (!i) continue;
      this.party.implants.push(i);
      this.found = i.kind === "cooling" ? say(this.street.people, "cooler") : say(this.street.people, "metal", { who: IMPLANTS[i.kind].name });
    }
  }
  /** Which of the dead is this, if it's one they can see? */
  at(x: number, y: number, within: number): Dead | null {
    const s = this.street, l = s.dead.filter((d) => inSight(s, d) && Math.hypot(d.x - x, d.y - 3 - y) <= within);
    return l.length ? l.reduce((a, b) => (Math.hypot(b.x - x, b.y - 3 - y) < Math.hypot(a.x - x, a.y - 3 - y) ? b : a)) : null;
  }
  /** You've pointed at one of them: whoever's in front says what they make of it. */
  pointAt(d: Dead) {
    if (this.mode === "there" || !this.street.people.length) return;
    const l = SEEN[d.mood === "after" ? "after" : d.mood === "down" ? (d.kind === "burns" ? "burnt" : "down") : d.mood === "asleep" ? "asleep" : d.kind === "slow" && (this.street.sun ?? 0) <= 0.12 ? "scorched" : (d.kind ?? "plain")];
    this.pass({ ...say(this.street.people, "look"), says: l[(d.id * 7 + d.rags) % l.length] });
  }
  wait() {
    if (this.mode === "walking" || this.mode === "waiting" || this.mode === "there") return;
    this.mode = "waiting";
    this.quieten();
    this.close = this.closeBy();
  }
  stop() {
    if (this.mode === "walking") {
      this.mode = "still";
      this.order = null;
      this.hangUp();
      this.quieten();
    } else if (this.mode === "waiting") this.ask(null);
  }
  get going(): boolean {
    return this.mode === "walking" || this.mode === "waiting";
  }
  get chased(): boolean {
    return chased(this.street);
  }

  // ------------------------------------------------------------------------------ a step of the clock
  private closeBy(): number[] {
    const s = this.street, out = s.people.filter((p) => !atHome(s.home, p.x, p.y));
    return near(s).filter((d) => (d.mood === "wandering" || d.mood === "back" || d.mood === "drawn") && !d.inside && d.id !== this.order?.put && out.some((p) => Math.hypot(p.x - d.x, p.y - d.y) < R.tooClose)).map((d) => d.id);
  }
  /** The one who listens hears a houseful your people didn't know about. */
  private listen(): Said | null {
    const { people } = this.street, ear = people[people.length - 1], n = this.nests.find((q) => !q.known && q.asleep > 0 && Math.hypot(q.door[0] - ear.x, q.door[1] - ear.y) <= R.listens);
    if (!n) return null;
    this.nests = this.nests.map((q) => (q === n ? { ...q, known: true } : q));
    this.street = { ...this.street, nests: this.nests };
    const p = this.w.places[n.place];
    if (p) {
      p.heard = Math.max(1, Math.round(n.asleep * (0.8 + ((n.door[0] * 7) % 5) * 0.1)));
      p.known = Math.max(1, p.known) as 1;
    }
    return say(people, "asleep", { in: n.called, count: roughly(n.asleep) });
  }
  private hearThem(): Came {
    const said = this.listen();
    return said ? this.ask(said) : null;
  }

  tick(): Came {
    if (!this.going || !this.street.people.length) return null;
    this.tune();
    this.gather();
    const before = this.street, hunted = chased(before);
    let order = this.order, hushed = false;
    // near enough to the one they're creeping up on, or it's near enough to them
    const put = order?.put === undefined ? undefined : before.dead.find((d) => d.id === order!.put);
    if (order && put && (put.mood === "asleep" || put.mood === "wandering" || put.mood === "drawn") && before.people.some((p) => Math.hypot(put.x - p.x, put.y - p.y) <= R.tricks.reach)) {
      if (!this.strike(put.id)) {
        this.mode = "still";
        this.order = null;
        this.hangUp();
        this.quieten();
        return "caught";
      }
      this.order = { ...order, ok: { dead: [], nests: order.ok.nests }, put: undefined };
      const on = this.mode === "waiting" ? choices(this.street, this.nav, order.going).best : null;
      if (on) this.choose(on);
      else if (this.mode === "waiting") this.hangUp();
      this.pass(this.found ?? say(before.people, "put"));
      this.found = null;
      return null;
    }
    if (this.mode === "walking" && order) {
      let line = lineAhead(before, order.going);
      if (!hunted) {
        // past the danger they straighten up and walk again
        if (order.going.pace !== "walk" && !order.insist && this.steps - order.low >= STAYS_LOW) {
          const any = whoHears(before, this.hush ? this.nextBit(line, R.looksAhead * STRAIGHTENS) : line, "walk");
          if (nobody(any)) order = { ...order, going: { ...order.going, pace: "walk" }, ok: any, told: null };
        }
        const ok = order.ok, soon = (l: number[], pace: Pace): Hearers => {
          const h = whoHears(before, this.nextBit(l), pace);
          return { ...h, dead: h.dead.filter((id) => !ok.dead.includes(id)), nests: h.nests.filter((i) => !ok.nests.includes(i)) };
        };
        let h = soon(line, order.going.pace);
        if (!nobody(h)) {
          // they go wide of them if there's room, and quietly if that's enough; if it isn't, they stop before it happens
          const walk = this.plan(order.to, order.along);
          if (walk) {
            order = { ...order, going: { ...order.going, walk, at: 0 } };
            line = lineAhead(before, order.going);
            h = soon(line, order.going.pace);
          }
          if (!nobody(h) && this.hush && !order.insist && order.going.pace !== "creep" && nobody(soon(line, "creep"))) {
            order = { ...order, going: { ...order.going, pace: "creep" }, low: this.steps };
            h = NONE;
            hushed = true;
          }
          this.order = order;
          if (h.dead.length > 0) {
            const behind = lineAhead(before, null), loud = R.heard[order.going.pace] * (before.loud ?? 1), up = near(before).filter((d) => d.mood !== "asleep" && h.dead.includes(d.id)), n = h.dead.length;
            // whatever matters most about them comes first
            const any = (kind: Kind) => up.some((d) => d.kind === kind), close = up.some((d) => nearestOn(behind, d.x, d.y).d <= loud);
            const line = h.told.length ? "listening" : close ? "close" : !up.length ? "sleeping" : any("hunts") ? "hunter" : any("burns") ? "burner" : any("quick") ? "quick" : any("big") ? "big" : any("walks") ? "walker" : any("slow") && (before.sun ?? 0) > 0.12 ? "sunned" : "ahead";
            return this.ask(say(before.people, line, { n, count: inWords(n) }));
          }
          if (h.nests.length > 0) return this.ask(null);
        }
      } else if (order.told && this.steps % 20 === 0 && worse(foretell(before, this.nav, order.going, order.going.pace).fate, order.told)) {
        this.order = order;
        return this.ask(say(before.people, "worse"));
      }
    }

    const going = this.mode === "walking" && order ? order.going : null, { street, at, happened } = step(before, this.nav, going), { home, people } = street;
    const last = people[people.length - 1], inside = people.map((p) => atHome(home, p.x, p.y));
    this.steps++;
    this.street = street;
    this.nests = street.nests as NestAt[];
    this.tell(happened);
    this.abroad ||= inside.includes(false);
    if (last.moving) this.string = this.string.length > 0 ? payOut(this.string, last.x, last.y) : inside[people.length - 1] || !home ? [] : [...home.gate, last.x, last.y];
    if (this.steps % 10 === 0) this.party.walked = Math.round(lengthOf(this.string));
    this.order = order && going ? { ...order, going: { ...going, at } } : order;
    if (this.sayFor > 0 && --this.sayFor === 0) this.said = null;
    if (hushed && !this.said && !this.hushed) {
      this.hushed = true;
      this.pass(say(people, "quiet"));
    }
    if (this.abroad && !inside.includes(false)) {
      this.mode = "gone";
      return "home";
    }
    const there = going !== null && at >= going.walk.total - 1e-6;
    if (there) this.order = null;

    const of = <K extends Happened["is"]>(is: K) => happened.filter((h): h is Extract<Happened, { is: K }> => h.is === is), [caught] = of("caught");
    if (caught) {
      this.mode = "still";
      this.order = null;
      this.hangUp();
      this.quieten();
      return "caught";
    }
    const heard = of("heard"), [told] = of("told"), [woken] = of("woken"), [stirred] = of("stirred"), lost = of("lost"), dropped = of("dropped"), nest = woken ?? stirred, nestSaid = nest ? say(people, woken ? "woken" : "stirring", { in: street.nests[nest.nest].called }) : null;
    if (!hunted) {
      if (woken) return this.ask(nestSaid);
      if (heard.length > 0) return this.ask(say(people, told ? "told" : heard.every((h) => h.woke) ? "woke" : "heard", { n: heard.length }));
      if (stirred) return this.ask(nestSaid);
    } else {
      if (nestSaid) this.pass(nestSaid);
      else if (told) this.pass(say(people, "told", { n: told.n }));
      if (dropped.length > 0) this.pass(say(people, "dropped", { n: chased(street) ? 1 : dropped.length }));
      else if (lost.length > 0 && !chased(street)) this.pass(say(people, "lost", { n: lost.length }));
    }
    if (there) {
      const after = near(street).filter((d) => d.mood === "after").length;
      if (!after && this.atDoor()) return "there";
      this.mode = "still";
      this.hangUp();
      if (after > 0) {
        this.said = say(people, "still", { n: after });
        this.sayFor = 0;
      }
      return this.hearThem();
    }
    if (this.mode === "waiting") {
      const close = this.closeBy(), o = this.order;
      if (o?.put !== undefined) {
        // the one they're standing still for: it's coming, or it isn't
        const it = street.dead.find((d) => d.id === o.put), off = it ? Math.min(...people.map((p) => Math.hypot(p.x - it.x, p.y - it.y))) : Infinity;
        const why: Line | null = !it || it.inside ? "went" : it.mood === "down" ? "dropped" : it.mood === "asleep" ? "dozed" : it.mood === "wandering" && off > R.tooClose * 1.6 ? "went" : this.steps - (o.since ?? 0) > R.tricks.patience / R.tick ? "stays" : null;
        if (why) {
          this.order = { ...o, put: undefined };
          return this.ask(say(people, why, { n: 1 }));
        }
      }
      if (close.some((id) => !this.close.includes(id))) return this.ask(say(people, "close"));
      this.close = close;
      if (o && o.put === undefined && this.steps % 5 === 0) {
        const three = choices(street, this.nav, o.going), had = this.best;
        // there's a gap: they don't stand and watch it close again
        if (three.best && !had && !chased(street)) return this.ask(say(people, "now", { n: this.blocked }));
        this.tags = three.tags;
        this.best = three.best;
        if (three.best || chased(street) || street.dead.some((d) => d.mood === "drawn")) this.trick = null;
        else if (this.steps % 20 === 0 || !this.trick) this.trick = this.steps % 20 === 0 ? this.something(o) : trickFor(street, this.nav, o.going);
      }
    }
    return chased(street) ? null : this.hearThem();
  }
  /** Something said in passing by one of them, if nobody's saying anything that matters. */
  remark(line: Line, who: string): boolean {
    if (this.said || this.mode !== "walking" || chased(this.street)) return false;
    this.pass({ ...say(this.street.people, line), who });
    return true;
  }
  private pass(said: Said) {
    this.said = said;
    this.sayFor = PASSING;
  }
  /** What they've stirred up belongs to the world: a house that's woken is empty now. */
  private tell(happened: Happened[]) {
    const { w } = this;
    for (const h of happened) {
      if (h.is === "woken" || h.is === "stirred") {
        const p = w.places[this.nests[h.nest].place];
        if (!p) continue;
        if (h.is === "woken") p.asleep = 0;
        p.loud = clamp(p.loud + (h.is === "woken" ? 45 : 14));
      }
    }
    for (const n of this.nests) if (w.places[n.place] && n.asleep !== w.places[n.place].asleep) w.places[n.place].asleep = n.asleep;
  }

  // ------------------------------------------------------------------------------ doors, gates, and being caught
  /** They've come to a door they were told to go to, or a gate. */
  private atDoor(): boolean {
    const b = this.bound, g = this.party;
    if (g.state === "back") return false;
    if (!b) return g.to.kind === "spot" && Math.hypot(this.lead.x - g.to.at[0], this.lead.y - g.to.at[1]) < AT_THE_DOOR;
    const at = standAt({ ...b, at: [0, 0] });
    return Math.hypot(this.lead.x - at[0], this.lead.y - at[1]) < AT_THE_DOOR;
  }
  /** Knock, or go in: from here the world's rules say what happens, and they ask you if they need to. */
  arrive() {
    const { w, party: g, bound: b } = this;
    if (b && (g.to.kind !== b.kind || g.to.id !== b.id)) {
      g.to = { ...b, at: standAt({ ...b, at: [0, 0] }) };
      const gives = b.kind === "place" ? KINDS[PLACE[b.id].kind].gives : [];
      if (b.kind === "camp") g.why = ["talk", "trade", "gift", "raid", "listen"].includes(g.why) ? g.why : "talk";
      else if (!gives.includes(g.why) && !["take", "clear", "look"].includes(g.why)) g.why = "anything" as For;
      g.stay = Math.max(g.stay, 1);
    }
    this.mode = "there";
    this.hangUp();
    this.quieten();
    g.street = false;
    g.far = Math.max(0.1, w.t - g.since);
    arrive(w, g, true);
  }
  /** They've come out again, and turned for home: back to walking them. */
  comeOut() {
    const g = this.party, lead = this.lead, left = partyPeople(this.w, g).map((p) => p.id);
    // an hour's a long time to stand outside a door: whatever was out there has forgotten why
    const dead = this.street.dead.map((d) => (d.mood === "after" ? { ...d, mood: "wandering" as const, goal: null, path: [], aim: null, quiet: 0, wait: 3 } : d));
    this.street = { ...this.street, dead, people: this.street.people.filter((p) => left.includes(p.who)) };
    g.street = true;
    this.mode = "still";
    this.round = [-1e6, -1e6];
    if (lead) this.gather(true);
  }
  /** One of the dead has hold of somebody: the world asks what to do about it. */
  caught() {
    const { w, party: g } = this, lead = this.lead, them = near(this.street).filter((d) => d.mood === "after" && Math.hypot(d.x - lead.x, d.y - lead.y) < 46), n = Math.max(1, them.length), on = streetAt(lead.x, lead.y)?.name;
    // a big one's worth three of the others, whoever's counting
    const m = Math.max(n, Math.round(them.reduce((k, d) => k + worth(d), 0))), bigs = them.filter((d) => d.kind === "big").length;
    const c = put(w, "caught", { party: g.id, where: `{a}, ${on ? `on ${on}` : "out there"}`, who: { a: g.people[0], n: String(n), m: String(m), ...roadOdds(w, g, m) } });
    if (c && this.woke) {
      const by = this.w.people[this.woke], me = by.id === g.people[0], l = this.waited ? (me ? CAME_ME : CAME) : me ? WOKE_ME : WOKE;
      c.says = inTurn(w, `${this.waited ? "came" : "woke"}${me ? ":me" : ""}`, l).replaceAll("{b}", by.name);
      this.woke = null;
    } else if (c && them.some((d) => d.kind === "hunts")) c.says += n === 1 ? " And it's army." : " And one's army.";
    else if (c && them.some((d) => d.kind === "burns")) c.says += n === 1 ? " And it's burning." : " And one's burning.";
    else if (c && bigs) c.says += n === 1 ? " And it's a big one." : bigs === 1 ? " And one's a big one." : ` And ${inWords(bigs)} of them are big ones.`;
  }
  /** It's been settled, one way or another: `down` of them won't be getting up. Returns where those fell. */
  settle(down: number): Down[] {
    const { w, party: g } = this, s = this.street, left = new Set(partyPeople(w, g).map((p) => p.id)), lead = this.lead, fell: Down[] = [];
    const nearest = s.dead.filter((d) => d.mood === "after").sort((a, b) => Math.hypot(a.x - lead.x, a.y - lead.y) - Math.hypot(b.x - lead.x, b.y - lead.y)), gone = new Set(nearest.slice(0, down).map((d) => d.id));
    for (const d of nearest.slice(0, down)) {
      fell.push({ x: d.x, y: d.y, rags: d.rags, left: d.left });
      const c = this.crowdOf(d.id);
      if (c) c.inside = true;
    }
    this.search(nearest.slice(0, down));
    // whoever's left loses them
    const dead = s.dead.filter((d) => !gone.has(d.id)).map((d) => (d.mood === "after" ? { ...d, mood: "wandering" as const, spot: [d.x, d.y] as [number, number], goal: null, path: [], aim: null, quiet: 0, wait: 9 } : d));
    this.street = { ...s, dead, people: s.people.filter((p) => left.has(p.who)) };
    if (!this.street.people.length) {
      this.mode = "gone";
      return fell;
    }
    g.street = true;
    this.mode = "still";
    // they ran: some way back along the string before anybody stopped
    if (g.orders === "run" && this.string.length > 2) {
      const long = lengthOf(this.string), at = Math.max(0, long - 90 - this.street.people.length * APART);
      this.lay(this.string, at);
    }
    // and somebody says how it went
    const how = w.passing && w.passing.at >= w.t - 0.02 && left.has(w.passing.who ?? "") ? w.passing : null;
    if (how) {
      this.pass({ line: "look", who: how.who, says: how.says, ...(this.found ? { and: this.found.says } : {}) });
      w.passing = null;
    } else if (this.found) this.pass(this.found);
    this.found = null;
    return fell;
  }
  /** Where the string will run from here on if they turn round now. */
  get way(): number[] {
    const o = this.order;
    if (!o) return [];
    const line = lineAhead({ ...this.street, people: [this.lead] }, o.going);
    return line;
  }
  get line(): number[] {
    return this.order && this.tags ? lineAhead(this.street, this.order.going) : [];
  }
}
/** How much longer it'll take, the way somebody'd say it. */
const longer = (more: number) => {
  const m = Math.max(1, Math.round(((more / WALKS) * 60) / 5)) * 5;
  return m <= 10 ? `${cap(inWords(m))} minutes` : m <= 15 ? "Quarter of an hour" : m <= 25 ? "Twenty minutes" : m <= 35 ? "Half an hour" : m <= 50 ? "Three quarters of an hour" : m <= 65 ? "An hour" : "Over an hour";
};
const NONE: Hearers = { dead: [], told: [], nests: [] };
const nobody = (h: Hearers) => h.dead.length === 0 && h.nests.length === 0;
