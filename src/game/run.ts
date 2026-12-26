// A game going on: the world and its clock, everyone moving about in it, and the group you're walking with. What you
// touch goes in; what the screen should say, how the map looks and where everybody is come out. The worker runs one of
// these, and so do the automatic players that test it.
import type { Scenery } from "../camp/look";
import type { GameMap } from "../map/mapData";
import { lookOf } from "../people/look";
import type { Look } from "../people/portrait";
import { pieceAt } from "../street/marks";
import { atHome, lookout } from "../street/home";
import { chased, inSight, near, sightOf } from "../street/plan";
import { R, type Pace } from "../street/rules";
import { clamp } from "../world/dice";
import type { Kept } from "../tell/pages";
import { asking } from "../tell/calls";
import { airOf, openingAir, type Air, type Cue } from "../tell/heard";
import { view, type View } from "../tell/view";
import { stopped } from "../world/advance";
import { coldDead, dayOf, hourOf, isDark, outIn, sunOn, weatherOf } from "../world/calendar";
import { GROUNDS, LOTS, NEAR, PLACE, PLACES } from "../world/content";
import { STARTS, buildingOf } from "../world/home";
import { inside, onRing, postAt } from "../world/land";
import { prowling } from "../world/night";
import { partyPeople } from "../world/places";
import { lampsNear } from "../world/streets";
import { home as cameHome } from "../world/trips";
import { POSTS, type P, type Party, type Person, type World } from "../world/types";
import { act, newLines, pass, slip, telling } from "./acts";
import { arrowsNear, ghostOf, Names, seesGhosts } from "./ghosts";
import { floorOf, indoorsAct, indoorsBeat } from "./indoors";
import { Crowd, Outside, type Lying } from "./crowd";
import { Ears } from "./ears";
import { Folk } from "./folk";
import { Foot, STEP_HOURS } from "./foot";
import type { Aim, Body, Floor, Moment, OnFoot, Out, Sign, Staked, Zed } from "./messages";
import { Rim } from "./rim";
import { sceneryOf, signsOf, tintOf, type Yards } from "./scenery";
import type { Town } from "./town";
import { cutAt, placeAt, Tracks } from "./tracks";
import type { Game } from "./types";

/** Hours of the day that go by in a second on screen. */
export const PACES_OF_TIME = { idle: 0.5, night: 0.9, out: 0.2, siege: 0.42, inside: 0.4, after: 1.6, days: [12, 48] as [number, number] };
const APART = 11, OUT_SIGHT = R.sight, NIGHT = 0.62;
const byPiece = new Map<number, { id: string; place: boolean }>();
for (const l of LOTS) for (const i of l.pieces) byPiece.set(i, { id: l.id, place: false });
for (const n of NEAR) for (const i of n.pieces) byPiece.set(i, { id: n.id, place: false });
for (const p of PLACES) for (const i of p.pieces) byPiece.set(i, { id: p.id, place: true });

/** How many times the map's been told where to look, by any game: so that a game that's just been opened is always looked at afresh. */
let aims = 0;

export class Running {
  foot: Foot | null = null;
  readonly tracks = new Tracks();
  private rim: Rim;
  private outside = new Outside();
  private folk = new Folk("blue", true, 5);
  private theirs = new Map<string, Folk>();
  private fallen: (Lying & { till: number })[] = [];
  private eye: { box: [number, number, number, number]; level: number } = { box: [1500, 8600, 2700, 9800], level: 3 };
  private walled = "";
  private ranFor = 0;
  private lastSiege: { t: number; killed: number } | null = null;
  private look = -1;
  private aimed: Aim = { n: 0, box: [0, 0, 1, 1], nearest: 3, follow: null };
  /** things worth hearing, since anybody last asked */
  heard: Cue[] = [];
  private ears_ = new Ears();
  kept: Kept | undefined;

  constructor(public g: Game, private town: Town, private crowd: Crowd, private map: GameMap | null, public yards: Yards = {}) {
    this.rim = new Rim(g.w.home);
    this.walls();
    this.tend(true);
    // somebody who was being walked with when the game was put away goes on by the rules
    for (const p of g.w.parties) p.street = false;
    g.ui.walking = null;
    this.tracks.follow(g.w, town);
    this.crowd.turn(isDark(g.w.t));
    const c = asking(g.w);
    if (c?.who.party) g.ui.look = { n: g.ui.look.n + 1, at: "party", id: c.who.party };
  }
  get w(): World {
    return this.g.w;
  }
  get dark(): boolean {
    return isDark(this.w.t + this.g.ahead) && this.g.ui.run?.kind !== "days";
  }
  /** Is anything going on that the clock should run for? */
  get running(): boolean {
    return !!this.g.ui.run || (this.foot?.going ?? false);
  }

  // ------------------------------------------------------------------------------ keeping up with the world
  /** Your wall has moved: the walking map has to know. */
  private walls() {
    const h = this.w.home, sign = JSON.stringify([h.ring, h.gate]);
    if (sign === this.walled) return;
    this.walled = sign;
    this.town.raise(h);
    this.rim = new Rim(h);
    this.crowd.clear((x, y) => inside(h.ring, x, y));
  }
  private tend(instant = false) {
    const { w } = this;
    this.scenery(); // the yard has to be laid out before anybody can stand in it
    this.folk.home(w, this.town, this.rim, this.yards.home ?? [], instant);
  }
  /** The world's moved on, or you've changed something: everything that hangs on it is worked out again. */
  private settle() {
    const { w, g } = this;
    this.walls();
    this.tracks.follow(w, this.town);
    if (g.ui.run?.kind !== "days") this.crowd.turn(isDark(w.t));
    this.crowd.left = Math.max(0.05, Math.min(1.5, w.dead.town / Math.max(1, w.dead.first)));
    this.crowd.cold = coldDead(weatherOf(w, dayOf(w.t)).heat);
    this.crowd.sorts(R.kinds.many(dayOf(w.t), w.below.phase), dayOf(w.t), w.below.phase);
    this.crowd.cook(sunOn(w, w.t));
    this.tend(g.ui.run?.kind === "days");
    const s = w.siege;
    if (s && !s.done) this.lastSiege = { t: s.t, killed: s.killed };
    else if (this.lastSiege) {
      if (!this.outside.lying.length || g.ui.run?.kind === "days") this.outside.after(this.rim, this.lastSiege.killed);
      this.lastSiege = null;
    }
    if (this.outside.lying.length && hourOf(w.t) === 17) this.outside.lying = [];
    this.fallen = this.fallen.filter((l) => l.till > w.t);
    if (this.foot && !w.parties.includes(this.foot.party)) this.dropFoot();
  }

  // ------------------------------------------------------------------------------ what you do
  act(a: string): void {
    const { g } = this, [verb, x = ""] = a.split(":"), was = g.w.home.tally.killed, asked = !!asking(g.w), indoors = !!g.w.inside;
    if (g.w.opening) {
      if (verb === "in") indoorsAct(g, a);
      return void this.heard.push(...this.ears_.indoors(g.w));
    }
    if (indoors && verb !== "in") return;
    if (verb === "foot") this.onFoot(x);
    else {
      if (verb === "walk" && this.foot?.party.id !== x) this.letGo();
      act(g, a);
      if (verb === "sun" && this.foot) g.ui.run = null; // on foot the clock goes at walking pace, and only while they walk
    }
    if (indoors && !g.w.inside) this.outside_();
    this.heard.push(...this.ears_.indoors(g.w));
    if (asked && verb === "answer" && this.foot) this.answered(g.w.home.tally.killed - was);
    if (this.foot && !asking(g.w) && (this.foot.party.holds || g.w.siege?.played)) {
      // nobody can walk with them and see to the wall as well; and there's no walking with somebody who's sat on the stairs
      this.letGo();
      act(g, "look:home");
    }
    if (g.ui.walking && !this.foot) this.takeUp(g.ui.walking);
    if (!g.ui.walking && this.foot) this.letGo();
    if (verb === "plan" && x === "send") this.heard.push({ what: "gate" });
    this.settle();
  }
  /** Back out on the pavement: what they did in there took hours, and those go by now. */
  private outside_() {
    this.hurry = this.foot?.mode === "there";
    this.g.ui.run = this.hurry ? { kind: "part", from: this.w.t, till: this.w.t + 24 } : null;
  }
  private hurry = false;
  private onFoot(what: string) {
    const f = this.foot;
    if (!f || asking(this.w)) return;
    if (what === "creep" || what === "walk" || what === "run") f.choose(what as Pace);
    else if (what === "wait") f.wait();
    else if (what === "put" || what === "let" || what === "call" || what === "round") {
      if (f.trick?.is === "call") this.heard.push({ what: "tut" });
      f.trying(what);
    }
    else if (what === "throw") {
      if (f.trick?.is === "throw") this.heard.push({ what: "tin", pan: clamp((f.trick.at[0] - f.lead.x) / 40, -0.8, 0.8), far: 0.3 });
      f.trying("throw");
    }
    else if (what === "stop") f.stop();
    else if (what === "on") f.goOn();
    else if (what === "home") f.goHome();
    else if (what === "stay" && f.mode === "there") this.g.ui.run = { kind: "part", from: this.w.t, till: this.w.t + 24 };
    this.g.ui.saying = null;
    this.g.ui.pages = [];
    this.pastTheDoor();
  }
  /** Told to go on when they're already standing at the door. */
  private pastTheDoor() {
    const f = this.foot;
    if (f?.mode === "walking" && !f.order) this.came("there");
  }
  private takeUp(id: string) {
    const { w, g } = this, p = w.parties.find((q) => q.id === id), t = p && this.tracks.all.get(id);
    if (!p || !t || !partyPeople(w, p).length) return void (g.ui.walking = null);
    delete p.holds;
    this.foot = new Foot(w, p, this.town, this.crowd, t.line, this.tracks.at(w, p, g.ahead));
    if (p.state === "there") {
      p.street = false;
      this.foot.mode = "there";
    }
  }
  private letGo() {
    const f = this.foot;
    if (!f) return;
    this.foot = null;
    this.g.ui.walking = null;
    if (f.mode !== "gone" && this.w.parties.includes(f.party)) {
      if (f.mode === "there") {
        f.letGo();
        f.party.street = false;
        return;
      }
      const { line, at } = f.letGo();
      this.tracks.set(this.w, f.party, line, at);
    } else this.crowd.taken.clear();
    if (this.g.ui.look.at === "party") act(this.g, `look:party:${f.party.id}`);
  }
  private dropFoot() {
    this.foot = null;
    this.g.ui.walking = null;
    this.crowd.taken.clear();
    act(this.g, "look:home");
  }
  /** You've said what to do about the ones that had hold of them. */
  private answered(down: number) {
    const f = this.foot!, { w } = this;
    if (!w.parties.includes(f.party) || !partyPeople(w, f.party).length) return this.dropFoot();
    if (f.mode === "there") {
      // still settling what happens at the door
      if (f.party.state === "back" && !asking(w)) this.out(f);
      return;
    }
    for (let k = 0; k < Math.min(3, down); k++) this.heard.push({ what: "blow", wait: k * 0.22 }, { what: "down", wait: k * 0.22 + 0.12 });
    for (const d of f.settle(down)) this.fallen.push({ ...d, how: d.left ? "back" : "side", till: w.t + 20 });
  }
  private out(f: Foot) {
    f.comeOut();
    this.hurry = false;
    this.g.ui.run = null;
    this.g.ui.look = { n: this.g.ui.look.n + 1, at: "party", id: f.party.id, near: true };
  }
  private came(what: "caught" | "there" | "home") {
    const f = this.foot!, { w, g } = this;
    if (what === "caught") {
      this.heard.push({ what: "after" }, { what: "after", wait: 0.25, pan: -0.5 });
      return f.caught();
    }
    if (what === "there") {
      f.arrive();
      if (f.party.state === "back" && !asking(w)) this.out(f);
      return;
    }
    // in through the gate
    this.crowd.taken.clear();
    f.party.street = false;
    f.party.state = "back";
    cameHome(w, f.party);
    this.heard.push({ what: "gate" });
    this.dropFoot();
    // whatever they've got to say for themselves, they say now, not when you next let time go by
    g.ui.told = w.t - 0.01;
    telling(g);
  }

  /** A touch on the map, turned into what it means. */
  touch(x: number, y: number, level: number, reach: number, ask: boolean): void {
    const { g, w } = this, f = this.foot, near = (p: readonly number[], d = reach) => Math.hypot(p[0] - x, p[1] - y) < d, a = this.meant(x, y, level, reach, near);
    if (f && f.mode !== "there" && !asking(w)) {
      // one of the dead, close to: what do they make of it?
      const one = level <= 3 ? f.at(x, y, Math.min(reach * 0.7, 6)) : null;
      if (one) return f.pointAt(one);
      const [kind, k2, id] = a?.split(":") ?? [];
      if (kind === "go" && (k2 === "place" || k2 === "camp") && id) f.goTo(x, y, ask, { kind: k2, id });
      else f.goTo(x, y, ask);
      g.ui.saying = null;
      this.settle();
      return;
    }
    if (a) this.act(a);
  }
  private meant(x: number, y: number, level: number, reach: number, near: (p: readonly number[], d?: number) => boolean): string | null {
    const { g, w } = this, h = w.home, ui = g.ui, piece = this.map ? pieceAt(this.map, x, y) : null, at = piece ? byPiece.get(piece.index) : undefined;
    if (w.over || w.inside) return null;
    if (ui.stakes) return at && !h.taken.some((t) => t.id === at.id) ? `stake:${at.id}` : inside(h.ring, x, y) ? null : `stake:spot:${Math.round(x)}:${Math.round(y)}`;
    if (w.siege?.played) {
      if (w.siege.done) return null;
      const who = this.folk.list.filter((b) => !b.who.startsWith("any:")).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
      if (who && near([who.x, who.y], Math.min(reach, 14))) return `siege:pick:${who.who}`;
      const [a, b] = onRing(h.ring, x, y);
      return Math.hypot(a - x, b - y) < 60 ? `siege:post:${postAt(h, x, y)}` : null;
    }
    if (asking(w) && !this.foot) return null;
    if (!this.foot && level >= 3)
      for (const p of w.parties) {
        const t = this.tracks.all.get(p.id);
        if (t && near(placeAt(t.line, this.tracks.at(w, p, g.ahead)))) return ui.look.at === "party" && ui.look.id === p.id ? `open:party:${p.id}` : `look:party:${p.id}`;
      }
    // a board first, since that's what you'd aim for
    const sign = signsOf(w).filter((s) => near([s.x, s.y])).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
    const place = sign?.id ?? (at?.place ? at.id : null);
    if (place && !inside(h.ring, ...PLACE[place].middle) && !h.taken.some((t) => t.id === place)) return `go:place:${place}`;
    for (const c of Object.values(w.camps)) {
      const s = GROUNDS[c.id];
      if (!inside(s.ring, x, y) && !near(onRing(s.ring, x, y), Math.min(reach, 24))) continue;
      if (this.foot) return `go:camp:${c.id}`;
      return c.met ? `open:camp:${c.id}` : `go:spot:${Math.round(x)}:${Math.round(y)}`;
    }
    if (this.foot) return null;
    const wall = onRing(h.ring, x, y), within = inside(h.ring, x, y);
    if (level <= 4 && near(wall, Math.min(reach * 0.6, 12))) return `open:wall:${postAt(h, x, y)}`;
    if (within) {
      const who = level <= 3 ? this.folk.list.filter((b) => !b.who.startsWith("any:")).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0] : null;
      if (who && near([who.x, who.y - 3], Math.min(reach * 0.7, 12))) return `open:person:${who.who}`;
      return at ? `open:building:${at.id}` : level >= 4 ? (ui.look.at === "home" ? "open:home" : "look:home") : "open:works";
    }
    if (at && h.taken.some((t) => t.id === at.id)) return `open:building:${at.id}`;
    // a house near home can be taken in; further off it's just somewhere to go
    if (at && level <= 3 && Math.hypot(wall[0] - x, wall[1] - y) < 150) return `open:building:${at.id}`;
    return `go:spot:${Math.round(x)}:${Math.round(y)}`;
  }
  see(box: [number, number, number, number], level: number) {
    this.eye = { box, level };
  }

  // ------------------------------------------------------------------------------ time
  /** So many seconds on screen. Says whether anything has moved, and whether the world has. */
  beat(seconds: number): { moved: boolean; changed: boolean } {
    const { g, w } = this, f = this.foot, was = asking(w)?.id ?? null, run = g.ui.run, words = f?.said ?? null;
    let changed = false, moved = false;
    if (w.opening) {
      changed = !!w.inside && indoorsBeat(g, seconds);
      this.heard.push(...this.ears_.indoors(w));
      return { moved: false, changed };
    }
    if (w.inside) {
      changed = indoorsBeat(g, seconds);
      this.heard.push(...this.ears_.indoors(w));
      if (!w.inside) {
        this.outside_();
        this.settle();
      }
      return { moved: !w.inside, changed };
    }
    if (f && f.going && !stopped(w)) {
      moved = true;
      for (let k = Math.max(1, Math.round((seconds * R.screenSpeed) / R.tick)) * (this.eye.level > 3 ? R.fromAbove.fast : 1); k > 0 && f.going && !stopped(w); k--) {
        const came = f.tick();
        if (slip(g, STEP_HOURS)) changed = true;
        // somebody's put one down without a sound, or nearly
        for (const d of f.felled.splice(0)) {
          this.heard.push({ what: "blow", loud: 0.6 }, { what: "down", loud: 0.7, wait: 0.12 });
          this.fallen.push({ ...d, how: d.left ? "back" : "side", till: w.t + 20 });
          changed = true;
        }
        if (came) {
          this.came(came);
          changed = true;
          break;
        }
        this.pastTheDoor();
      }
      if (!f.going) changed = true;
    } else if (run) {
      moved = true;
      this.ranFor += seconds;
      const t = PACES_OF_TIME, pace = run.kind === "days" ? Math.min(t.days[1], t.days[0] + Math.max(0, this.ranFor - 3) * 6) : w.siege?.played ? t.siege : f ? (this.hurry ? t.after : t.inside) : w.parties.length ? t.out : this.dark ? t.night : t.idle;
      // never more than a day or so at once: each half hour has to happen
      if (pass(g, Math.min(pace * seconds, 6))) changed = true;
      if (f && f.mode === "there" && f.party.state === "back" && !asking(w)) {
        this.out(f);
        changed = true;
      }
    }
    if (!g.ui.run) this.ranFor = 0;
    if (f && f.mode !== "there") this.heard.push(...this.ears_.walking(seconds, f.going && f.mode === "walking" ? (f.order?.going.pace ?? null) : null, f.lead, near(f.street)));
    if (f?.lead && f.mode !== "there" && moved) {
      const seer = f.street.people.find((p) => seesGhosts(w, p.who));
      this.names.step(seconds, seer ? near(f.street).filter((d) => !d.inside && inSight(f.street, d)) : [], seer ?? null);
      // the first time, whoever it is says so; and some other day, about the arrows
      if (seer && this.names.on !== null && !w.flags.ghosts && f.remark("names", seer.who)) w.flags.ghosts = dayOf(w.t) + 1;
      else if (seer && w.flags.ghosts > 0 && w.flags.ghosts <= dayOf(w.t) && arrowsNear(w, seer.x, seer.y, 40).length && f.remark("arrows", seer.who)) w.flags.ghosts = -1;
    }
    if (f && f.said !== words) changed = true; // something said in passing, or it's been said long enough
    if (changed && g.ui.run?.kind !== "days") this.heard.push(...this.ears_.wall(w));
    if (changed) this.settle();
    const now = asking(w)?.id ?? null;
    if (now && now !== was) {
      const c = asking(w)!;
      // what's seen in one of the old boxes comes on, and stops, the way it did that day
      this.heard.push({ what: c.what === "morning_3" ? "stop" : c.who.morning ? "eye" : "call" });
      if (c.who.party && !this.foot) this.g.ui.look = { n: g.ui.look.n + 1, at: "party", id: c.who.party };
      changed = true;
    }
    // everybody about the place
    if (this.folk.step(seconds, this.town, true)) moved = true;
    for (const [id, l] of this.theirs) if (this.shows(GROUNDS[id].middle, 200) && l.step(seconds, this.town, true)) moved = true;
    if (this.running && !stopped(w)) {
      const fast = f ? 1 : 1.6;
      for (const e of this.eyes()) if (this.shows([e.x, e.y], e.r)) this.crowd.stir(this.crowd.near(e), seconds * fast, this.town.theirs);
    }
    // the ones outside your wall never stand still, whatever the clock's doing
    if (!w.over) {
      this.outside.match(this.rim, w.siege, prowling(w), g.ui.run?.kind === "days");
      if (this.outside.step(this.rim, seconds * (w.siege?.played ? 1.6 : 1)) && this.shows(w.home.middle, 170)) moved = true;
    }
    return { moved, changed };
  }
  private shows([x, y]: readonly number[], r: number): boolean {
    const [x0, y0, x1, y1] = this.eye.box;
    return x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;
  }

  // ------------------------------------------------------------------------------ what the screen needs
  private eyes(): Moment["eyes"] {
    const { w, g } = this, f = this.foot, { sees } = outIn(w, w.t), dim = (this.dark ? NIGHT : 1) * sees, h = w.home, out: Moment["eyes"] = [];
    if (!w.over) out.push({ x: h.middle[0], y: h.middle[1], r: lookout(sees) });
    for (const p of w.parties) {
      if (f?.party === p) {
        if (f.mode !== "there" && f.lead) out.push({ x: f.lead.x, y: f.lead.y - 3, r: sightOf(f.street) });
        continue;
      }
      const t = this.tracks.all.get(p.id);
      if (!t || !partyPeople(w, p).length) continue;
      const [x, y] = placeAt(t.line, this.tracks.at(w, p, g.ahead));
      out.push({ x, y, r: OUT_SIGHT * dim });
    }
    for (const t of h.taken) if (t.post && t.crew > 0) out.push({ x: buildingOf(t.id).middle[0], y: buildingOf(t.id).middle[1], r: 60 * dim });
    // a friend's gate lamp is as good as your own
    for (const c of Object.values(w.camps)) if (!c.gone && c.met && tintOf(w, c.id) === "green") out.push({ x: GROUNDS[c.id].middle[0], y: GROUNDS[c.id].middle[1], r: 135 * dim });
    return out;
  }
  private groupBodies(p: Party): Body[] {
    const t = this.tracks.all.get(p.id), people = partyPeople(this.w, p);
    if (!t || p.state === "there") return [];
    const d = this.tracks.at(this.w, p, this.g.ahead), back = p.state === "back", moving = !!this.g.ui.run;
    return people.map((q, i): Body => {
      const at = back ? Math.min(t.long, d + i * APART) : Math.max(0, d - i * APART), [x, y] = placeAt(t.line, at), [ax] = placeAt(t.line, back ? Math.max(0, at - 4) : at + 4);
      return { who: q.id, x, y, walked: d + i * 0.7, left: ax < x, moving, ...this.whose(q) };
    });
  }
  /** One of yours, with the gold scarf; or somebody lent by another camp, with one in the colour of theirs. */
  private whose(q: Person): Pick<Body, "yours" | "scarf"> {
    return q.camp !== "home" && this.w.camps[q.camp] ? { yours: false, scarf: tintOf(this.w, q.camp) } : { yours: true };
  }
  moment(n: number, made: number): Moment {
    const { w, g } = this, f = this.foot, h = w.home, close = this.eye.level <= 3, eyes = this.eyes(), dead: Zed[] = [], bodies: Body[] = [], have = new Set<number>();
    // a quick one jerks its head round every second or so, even when it's got nowhere to go
    const jerks = (id: number) => (n + id * 13) % 29 < 3;
    const sun = this.dark ? 0 : sunOn(w, w.t);
    const zed = (d: { id: number; x: number; y: number; walked: number; left: boolean; walks: number; rags: number; hair: number; mood?: string; kind?: string }): Zed => {
      const after = d.mood === "after", kind = d.kind === "ear" ? (after ? undefined : "still") : (d.kind as Zed["kind"]);
      return { ...(d.mood === "down" ? { down: true } : {}), ...(kind === "burns" || (kind === "slow" && sun > 0.12) ? { steam: true } : {}), id: d.id, x: d.x, y: d.y, walked: d.walked, left: kind === "quick" && !after && jerks(d.id) ? !d.left : d.left, walks: d.walks, rags: d.rags, hair: d.hair, asleep: d.mood === "asleep", after, ...(kind ? { kind } : {}) };
    };
    if (f && f.lead) for (const d of [...near(f.street), ...f.street.dead.filter((q) => q.mood === "down")]) if (!d.inside && inSight(f.street, d) && !have.has(d.id)) {
      have.add(d.id);
      dead.push(zed(d));
    }
    for (const e of eyes) if (this.shows([e.x, e.y], e.r)) for (const d of this.crowd.near(e)) if (!have.has(d.id) && !this.crowd.taken.has(d.id)) {
      have.add(d.id);
      dead.push(zed(d));
    }
    const siege = w.siege && !w.siege.done && w.siege.who === "dead";
    for (const a of this.outside.list) if (eyes.some((e) => (a.x - e.x) ** 2 + (a.y - e.y) ** 2 < e.r ** 2)) dead.push({ ...zed(a), after: !!siege && a.is !== "about" && a.is !== "off" && a.kind !== "still", ...(a.kind === "big" && a.is === "at" ? { knocks: true } : {}) });
    if (!w.over && this.shows(h.middle, 180)) bodies.push(...this.folk.list);
    if (f?.lead && f.mode !== "there") for (const p of f.street.people) bodies.push({ who: p.who, x: p.x, y: p.y, walked: p.walked, left: p.left, moving: p.moving && f.mode === "walking", low: f.order?.going.pace === "creep", ...this.whose(w.people[p.who]), ...(w.people[p.who].camp === "home" && atHome(f.street.home, p.x, p.y) ? { tint: "blue" as const } : {}) });
    const out: Out[] = [], lights: Moment["lights"] = [];
    for (const p of w.parties) {
      const people = partyPeople(w, p), t = this.tracks.all.get(p.id);
      if (!people.length || !t) continue;
      // at a door they're wherever the road brought them, whoever's walking them
      const me = f?.party === p ? f : null, walked = !!me?.lead && me.mode !== "there", d = walked ? 0 : this.tracks.at(w, p, g.ahead), [x, y] = walked ? [me!.lead.x, me!.lead.y] : placeAt(t.line, d);
      out.push({ id: p.id, who: me?.lead?.who ?? people[0].id, x, y, d, back: p.state === "back", inside: p.state === "there" && p.to.kind !== "spot", late: w.t > p.due + 0.5 });
      if (close && !me) bodies.push(...this.groupBodies(p));
      if (this.dark && !(p.state === "there" && p.to.kind === "place")) lights.push({ x, y, r: 26 });
    }
    // anybody else's people, while somebody of yours can see them
    for (const [id, s] of Object.entries(GROUNDS)) {
      const c = w.camps[id], seen = c && !c.gone && close && this.shows(s.middle, 160) && eyes.some((e) => inside(s.ring, e.x, e.y) || Math.hypot(onRing(s.ring, e.x, e.y)[0] - e.x, onRing(s.ring, e.x, e.y)[1] - e.y) < e.r);
      if (!seen) {
        this.theirs.delete(id);
        continue;
      }
      let l = this.theirs.get(id);
      if (!l) this.theirs.set(id, (l = new Folk(tintOf(w, id), false, id.length * 31)));
      l.theirs(c, s, this.town, this.yards[id] ?? [], this.dark);
      bodies.push(...l.list);
    }
    const trouble: Moment["trouble"] = [];
    if (this.dark) {
      if (!w.over) {
        lights.push({ x: h.fire[0], y: h.fire[1], r: 27, hearth: true });
        if (h.lit) for (const [x, y] of this.lamps) lights.push({ x, y, r: 34 });
        for (const b of this.folk.list) if (b.who.startsWith("any:") ? w.siege && !w.siege.done : /^(post|watch)/.test(this.folk.doingOf(b.who))) lights.push({ x: b.x, y: b.y, r: 15 });
      }
      // the street lamps round any power yard somebody's started up
      for (const p of PLACES) if (STARTS[p.kind] === "power" && w.places[p.id].on != null) {
        let l = this.litUp.get(p.id);
        if (!l) this.litUp.set(p.id, (l = lampsNear(p.stand[0], p.stand[1])));
        for (const [x, y] of l) if (this.shows([x, y], 24)) lights.push({ x, y, r: 21 });
      }
      for (const [id, s] of Object.entries(GROUNDS)) if (w.camps[id]?.met && !w.camps[id].gone) lights.push({ x: s.fire[0], y: s.fire[1], r: 46, ...(w.camps[id].temper === "machines" ? { cold: true } : {}) });
    }
    if (w.siege && !w.siege.done) for (const post of POSTS) if (w.siege.on[post] > 0) trouble.push({ x: this.rim.along(post, 0, 1, 10)[0], y: this.rim.along(post, 0, 1, 10)[1], n: w.siege.on[post] });
    const foot: OnFoot | null = f && f.lead && f.mode !== "there" ? { id: f.party.id, pace: f.mode === "walking" ? (f.order?.going.pace ?? null) : null, string: f.string, way: f.way, line: f.line, heard: { creep: R.heard.creep * (f.street.loud ?? 1), walk: R.heard.walk * (f.street.loud ?? 1), run: R.heard.run * (f.street.loud ?? 1) } } : null;
    // the one who's still got a chip in sees rather more than that
    const seer = f?.lead && f.mode !== "there" && close ? f.street.people.find((p) => seesGhosts(w, p.who)) : undefined;
    const ghost = seer && this.names.on !== null ? ghostOf(this.names.on, (w.t + g.ahead) / 24) : null, arrows = seer ? arrowsNear(w, seer.x, seer.y, sightOf(f!.street) - 6).flatMap((a) => [a.x, a.y, a.dx, a.dy]) : [];
    return { n, made, ghost, arrows, running: this.running, hour: hourOf(w.t + g.ahead), bodies, dead, lying: [...this.outside.lying, ...this.fallen.map(({ till: _, ...l }) => l)], out, foot, eyes, lights, trouble };
  }
  private names = new Names();
  private lamps: P[] = [];
  private litUp = new Map<string, P[]>();
  scenery(): Scenery {
    const s = sceneryOf(this.w, this.g.ui.stakes, this.yards, this.town.open, this.g.ui.run?.kind === "days");
    this.lamps = s.camps[0].lamps;
    return s;
  }
  signs(): Sign[] {
    return signsOf(this.w);
  }
  /** The floor of the building they're in, if they're in one with you. */
  floor(): Floor | null {
    return floorOf(this.g);
  }
  /** What there is to hear all the time, from where you're looking. */
  air(start: boolean): Air {
    const { w, g, eye } = this, [x0, y0, x1, y1] = eye.box, f = this.foot, at = f?.lead && f.mode !== "there" ? f.lead : { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    if (w.opening && !start) return openingAir(w);
    return airOf(w, g.ahead, { x: at.x, y: at.y, level: eye.level }, { start, foot: !!f, days: g.ui.run?.kind === "days", dead: f && f.mode !== "there" ? near(f.street).filter((d) => d.mood !== "asleep").length : 0 });
  }
  view(): View {
    return view(this.g, this.kept, this.foot);
  }
  looks(): Record<string, Look> {
    const out: Record<string, Look> = {};
    for (const p of Object.values(this.w.people)) out[p.id] = lookOf(this.w, p);
    return out;
  }
  routes(): { routes: Record<string, number[]>; plan: number[] | null; stakes: Staked | null } {
    const p = this.g.ui.plan, s = this.g.ui.stakes;
    return { stakes: s?.more.length ? { lines: newLines(this.w, s.ring).map((l) => l.flat()), ties: s.more.flatMap((m) => m.at) } : null, routes: Object.fromEntries([...this.tracks.all].map(([id, t]) => [id, t.line])), plan: p ? this.town.way(this.w.home.gate, p.to.at) : null };
  }
  /** Where the map ought to be looking. */
  aim(): Aim {
    const { g, w } = this, l = g.ui.look, h = w.home;
    if (l.n === this.look && !(this.foot && this.aimed.follow !== this.foot.party.id)) return this.aimed;
    this.look = l.n;
    const ring = h.ring.map((p) => p[0]), down = h.ring.map((p) => p[1]), home: Aim["box"] = [Math.min(...ring), Math.min(...down), Math.max(...ring), Math.max(...down)];
    const with_ = (b: Aim["box"], ...at: P[]): Aim["box"] => [Math.min(b[0], ...at.map((p) => p[0])), Math.min(b[1], ...at.map((p) => p[1])), Math.max(b[2], ...at.map((p) => p[0])), Math.max(b[3], ...at.map((p) => p[1]))];
    const n = ++aims, set = (box: Aim["box"], nearest: Aim["nearest"], follow: string | null = null): Aim => (this.aimed = { n, box, nearest, follow });
    if (this.foot) return this.foot.lead && this.foot.mode !== "there" ? set([this.foot.lead.x, this.foot.lead.y, this.foot.lead.x, this.foot.lead.y], 2, this.foot.party.id) : set([...this.foot.party.to.at, ...this.foot.party.to.at] as Aim["box"], 2, this.foot.party.id);
    if (l.at === "party" && l.id) {
      const p = w.parties.find((q) => q.id === l.id), t = p && this.tracks.all.get(p.id);
      if (p && t) return set(with_([...h.gate, ...h.gate] as Aim["box"], placeAt(t.line, this.tracks.at(w, p, g.ahead)), p.to.at), 4, p.id);
    }
    if (l.at === "spot" && l.x !== undefined && l.y !== undefined) {
      const at: P = [l.x, l.y];
      return set(g.ui.plan ? with_(home, at) : [l.x - 40, l.y - 40, l.x + 40, l.y + 40], g.ui.plan ? 3 : 3);
    }
    // staking out a wall: home, and enough of what's round it to choose from
    if (l.at === "round") return set([home[0] - 86, home[1] - 86, home[2] + 86, home[3] + 86], 3);
    return set(home, 3);
  }
}
export { cutAt, chased };
