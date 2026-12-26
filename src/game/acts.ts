// Everything you can do, as a short string: "open:person:mara", "job:mara:mend", "plan:send", "answer:c12:1", "sun".
// The words on the screen carry these, so whatever can be touched can be tested. Works on the game it's given.
import said from "../content/world/said.json";
import { STEP, step, stopped } from "../world/advance";
import { dayOf, hourOf, isDark, light, nextPart } from "../world/calendar";
import { answer } from "../world/calls";
import { fillGap, spare as spareOf, strike, talkAt, tellable, wouldDo, weighTable } from "../world/camps";
import { keysOf, wouldSellKey } from "../world/keys";
import { GROUNDS, N, NEARBY, PLACE, PLACES } from "../world/content";
import { inTurn, sum } from "../world/dice";
import { dealFor, errands, inGame, isSmall, seeToIt, unseen } from "../world/errands";
import { buildingOf, cornersOf as OUTLINE, costOf, foreman, mood, noStores, start, stopWork, weigh } from "../world/home";
import { apart, around, inside, joined, onRing, outTo, plot, ringRound, share } from "../world/land";
import { doctorFor, fit } from "../world/lives";
import { lookAt, looker, NEEDLE } from "../world/metal";
import { askFor } from "../world/spies";
import { hands, over, shootEar } from "../world/night";
import { able, athome, canGo, stat } from "../world/people";
import { tieUp, thinker } from "../world/story";
import { streetAt } from "../world/streets";
import { reckon, send, standAt, turnBack } from "../world/trips";
import { couldCome } from "../world/lent";
import { partyPeople } from "../world/places";
import { GOODS, POSTS, type For, type Good, type How, type Job, type Person, type Post, type Tell, type Trouble, type World } from "../world/types";
import { cap, capitals } from "../world/words";
import { clock } from "../tell/home";
import { friendIn, HOWS, TROUBLES, whys, wouldGo, wouldPass } from "../tell/going";
import { waits } from "../tell/blocks";
import { ourSide } from "../tell/camps";
import { enter, indoorsAct } from "./indoors";
import type { Game, Plan, Stakes, Ui } from "./types";

export const newUi = (): Ui => ({ pages: [], plan: null, stakes: null, tying: null, moving: null, run: null, told: 0, saying: null, answered: "", report: { from: 0, title: "The last few days" }, look: { n: 1, at: "home" }, walking: null, indoors: null });
export const newGame = (w: World): Game => ({ w, ui: { ...newUi(), told: w.t }, ahead: 0 });
/** More than this many groups out at once and there's nobody left to miss them. */
export const MOST_OUT = 3;
/** How much one touch puts in a bag. */
export const HANDFUL: Record<Good, number> = { food: 5, water: 5, medicine: 1, timber: 5, charge: 2, rounds: 5, parts: 2, filters: 1, plm: 1, papers: 1 };

const pick = (w: World, l: readonly string[]) => inTurn(w, l[0].slice(0, 16), l);
const say = (g: Game, who: string | null, words: string, party?: string) => {
  g.ui.saying = { who, where: who ? (g.w.people[who]?.name ?? "") : "", words, at: g.w.t, party };
};
const look = (g: Game, at: Ui["look"]["at"], more: Partial<Ui["look"]> = {}) => (g.ui.look = { n: g.ui.look.n + 1, at, ...more });
const push = (g: Game, id: string) => {
  const l = g.ui.pages, i = l.indexOf(id);
  if (i >= 0) l.length = i + 1;
  else l.push(id);
};
/** Whoever would do a job best, out of those who aren't already on something you asked for. */
const bestFor = (w: World, by: (p: Person) => number) => athome(w).filter((p) => canGo(w, p) && !p.set).sort((a, b) => by(b) - by(a))[0] ?? null;

export function act(g: Game, a: string): void {
  const { w, ui } = g, [verb, x = "", y = "", z = ""] = a.split(":"), asked = w.calls.length > 0;
  if (verb === "in") return indoorsAct(g, a);
  if (w.inside) return; // one thing at a time
  switch (verb) {
    // --- looking at things
    case "open": {
      const id = a.slice(5);
      if (w.table && id !== "table") return;
      ui.answered = "";
      if (id === "report" && ui.report.from >= ui.told - 0.01) ui.report = { from: w.t - 24 * 4, title: "The last few days" };
      if (id === "found") ui.tying = null;
      return push(g, id);
    }
    case "back":
      ui.pages.pop();
      ui.tying = null;
      ui.answered = "";
      return;
    case "shut":
      ui.pages = [];
      ui.tying = null;
      ui.answered = "";
      return;
    case "hush":
      ui.saying = null;
      w.passing = null;
      return;
    case "look":
      ui.pages = [];
      if (x === "home" || x === "wall") return void look(g, x);
      if (x === "party" && w.parties.some((p) => p.id === y)) return void look(g, "party", { id: y });
      if (x === "place" && PLACE[y]) return void look(g, "spot", { x: PLACE[y].stand[0], y: PLACE[y].stand[1] });
      if (x === "camp" && GROUNDS[y]) return void look(g, "spot", { x: GROUNDS[y].middle[0], y: GROUNDS[y].middle[1] });
      return;
    case "walk":
      if (asked || !w.parties.some((p) => p.id === x)) return;
      ui.pages = [];
      ui.walking = x;
      ui.run = null;
      look(g, "party", { id: x, near: true });
      return;
    case "above":
      ui.walking = null;
      return;

    // --- somebody needed you
    case "answer": {
      const c = w.calls.find((q) => q.id === x), i = Number(y);
      if (!c || !(i >= 0 && i < c.tags.length)) return;
      ui.pages = [];
      ui.saying = null;
      w.flags[`said:${c.what}`] = i;
      const envoy = c.tags[i].do === "envoy" ? c.camp : null, fetch = c.tags[i].do === "fetch" ? c.camp : null, news = w.news.length;
      w.passing = null; // whatever was said before you answered has been heard
      answer(w, x, i);
      if (fetch && !w.calls.length) return go(g, "camp", fetch, "raid");
      if (envoy && !w.calls.length) return go(g, "camp", envoy, "talk");
      if (w.table) push(g, "table");
      if (w.siege?.played) {
        look(g, "wall");
        ui.moving = null;
      }
      // whatever came of it is said there and then: by whoever it was, or as news
      if (!w.passing) telling(g, w.news.slice(news));
      return;
    }

    // --- "I'll take them in"
    case "inside": {
      const c = w.calls.find((q) => q.id === x), i = Number(y), party = c?.who.party;
      if (!c || !party || !(i >= 0 && i < c.tags.length)) return;
      answer(w, x, i);
      return enter(g, party);
    }

    // --- time
    case "sun":
      if (stopped(w) || ui.plan || ui.stakes || w.siege?.played) return;
      ui.pages = [];
      ui.saying = null;
      ui.report = { from: w.t, title: "Since then" };
      ui.run = x === "days" ? { kind: "days", from: w.t, till: w.t + 24 * 366 } : { kind: "part", from: w.t, till: x === "dawn" ? nextDawn(w.t) : nextPart(w.t) };
      ui.told = w.t;
      return;
    case "stop":
      if (ui.run) halt(g);
      return;
  }
  if (asked && waits(verb)) return; // they're waiting for an answer

  switch (verb) {
    // --- people
    case "held": {
      const p = w.people[x];
      if (p?.away?.why !== "held") return;
      ui.pages = [];
      askFor(w, p);
      return;
    }
    case "job": {
      const p = w.people[x];
      if (!p || p.dead || p.camp !== "home") return;
      if (y === "free") {
        p.set = false;
        foreman(w);
        say(g, x, pick(w, said.free));
      } else {
        p.job = y as Job;
        p.set = true;
        say(g, x, pick(w, (said.job as Record<string, string[]>)[y] ?? said.free));
      }
      if (ui.pages[ui.pages.length - 1] === `jobs:${x}`) ui.pages.pop();
      return;
    }
    case "mend": {
      const p = bestFor(w, (q) => able(w, q, "strength", "building") - (q.job === "mend" ? 50 : 0) - (q.job === "watch" ? 4 : 0) - (q.id === w.leader ? 3 : 0));
      if (!p) return;
      p.job = "mend";
      p.set = true;
      say(g, p.id, pick(w, said.job.mend));
      return;
    }
    case "fit": {
      const p = w.people[x], i = w.home.implants[Number(y)];
      if (!p || !i) return;
      const d = doctorFor(w, p);
      if (!d) return;
      const how = fit(w, p, i, d);
      ui.pages = ui.pages.filter((q) => q !== `fit:${x}` && q !== "metal");
      if (how !== "died") say(g, d.id, how === "well" ? `It's in. ${p.name} wants a week in bed, and says it's cold.` : `It's in. It didn't want to be. ${p.name}'s in a bad way.`);
      return;
    }

    /** Somebody has it in bits, to see what it really is. */
    case "lookat": {
      const i = w.home.implants[Number(x)], p = looker(w);
      if (!i || i.looked) return;
      return p ? say(g, p.id, lookAt(w, i, p)) : say(g, null, "There's nobody here who'd know what they were looking at.");
    }

    // --- the stores
    case "needle": {
      const n = Number(x);
      if (!(n >= 1 && n <= 4)) return;
      if (n === NEEDLE.all && w.flags.needle !== n) mood(w, "What we do in the mornings", -3);
      w.flags.needle = n;
      return;
    }
    case "rations":
      w.home.rations = x === "short" ? "short" : "full";
      return say(g, null, pick(w, x === "short" ? said.short : said.full));
    case "lit":
      w.home.lit = x === "on";
      w.flags.relight = 0;
      return say(g, null, pick(w, x === "on" ? said.lit : said.dark));
    case "warm":
      if (x === "wood" || x === "charge" || x === "none") w.home.warm = x;
      return;

    // --- building
    case "start": {
      const what = a.slice(6);
      if (costOf(w, what).stop || !start(w, what)) return;
      const p = athome(w).filter((q) => q.job === "build")[0] ?? bestFor(w, (q) => able(w, q, "strength", "building"));
      if (p && !p.set && p.job !== "watch") p.job = "build";
      ui.answered = pick(w, costOf(w, what).days > 5 ? said.built_long : said.built_on);
      return;
    }
    case "stopwork":
      stopWork(w, x);
      if (ui.pages[ui.pages.length - 1] === `work:${x}`) ui.pages.pop();
      return;
    case "first": {
      const i = w.home.works.findIndex((q) => q.id === x);
      if (i > 0) w.home.works.unshift(...w.home.works.splice(i, 1));
      ui.pages.pop();
      return;
    }
    case "crew": {
      const t = w.home.taken.find((q) => q.id === x), n = Number(y);
      if (!t?.post || !n || t.crew + n < 0 || t.crew + n > 6 || w.home.settlers - n < 0) return;
      t.crew += n;
      w.home.settlers -= n;
      return;
    }
    case "stake":
      return stake(g, x, y, z);

    // --- sending people out
    case "go":
      return go(g, x, y, z);
    case "plan":
      return plan(g, x, y);
    case "party": {
      const p = w.parties.find((q) => q.id === x);
      if (!p || y !== "home" || !w.radio || p.state === "back") return;
      if (!partyPeople(w, p).length) return say(g, null, "It's only hissing. Nobody's picking up.");
      turnBack(w, p);
      ui.pages = [];
      return say(g, p.people[0], pick(w, said.called), p.id);
    }

    // --- the others
    case "talk": {
      const c = w.camps[x];
      if (!c || !w.radio || c.gone || c.met < 2 || (c.last.radio != null && w.t - c.last.radio < 20)) return;
      c.last.radio = w.t;
      ui.pages = [];
      talkAt(w, x, null);
      return;
    }
    case "table":
      return table(g, x, y);

    // --- what doesn't add up
    case "tie": {
      if (!w.found.includes(x)) return;
      if (!ui.tying) ui.tying = x;
      else if (ui.tying === x) ui.tying = null;
      else {
        const was = w.tied.length, says = tieUp(w, ui.tying, x, null), who = thinker(w)?.id ?? null;
        ui.answered = says ? "" : pick(w, said.notied);
        ui.tying = null;
        if (says && w.tied.length > was) say(g, who, says);
      }
      return;
    }

    case "siege":
      return siege(g, x, y);
  }
}
export const nextDawn = (t: number) => {
  const today = Math.ceil(light(dayOf(t)).dawn * 2) / 2 + dayOf(t) * 24;
  return today > t + 0.25 ? today : Math.ceil(light(dayOf(t) + 1).dawn * 2) / 2 + (dayOf(t) + 1) * 24;
};

// ------------------------------------------------------------------------------------------ going out
function go(g: Game, kind: string, id: string, more: string) {
  const { w, ui } = g;
  let to: Plan["to"] | null = null, why: string | undefined;
  if (kind === "place" && PLACE[id]) [to, why] = [{ kind: "place", id, at: PLACE[id].stand }, more];
  else if (kind === "camp" && w.camps[id]?.met) [to, why] = [{ kind: "camp", id, at: standAt({ kind: "camp", id, at: [0, 0] }) }, more];
  else if (kind === "spot" && Number.isFinite(Number(id)) && Number.isFinite(Number(more))) to = { kind: "spot", id: "", at: [Number(id), Number(more)] };
  else if (kind === "look") {
    [to, why] = [{ kind: "spot", id: "", at: unseen(w) ?? PLACES[0].stand }, "look"];
  }
  if (!to) return;
  const can = whys(w, to), was = ui.plan, fits = why && can.includes(why as For) ? (why as For) : was && can.includes(was.why) ? was.why : can[0];
  // one's enough to stand in a queue, and it had better be somebody they've never seen
  const alone = fits === "listen" ? wouldPass(w, to.id, athome(w)) : null;
  ui.plan = { to, people: alone ? [alone.id] : was?.people.length ? was.people : wouldGo(w, fits === "look" || fits === "talk" ? 2 : 3), why: fits, how: was?.how ?? (to.kind === "camp" ? "as usual" : "quietly"), trouble: was?.trouble ?? "call", with: was?.with ?? noStores() };
  ui.pages = [];
  ui.saying = null;
  ui.stakes = null;
  ui.run = null;
  look(g, "spot", { x: to.at[0], y: to.at[1] });
}
const after = <T,>(l: readonly T[], x: T) => l[(l.indexOf(x) + 1) % l.length];
function plan(g: Game, what: string, which: string) {
  const { w, ui } = g, p = ui.plan;
  if (!p) return;
  switch (what) {
    case "who": {
      if (!which) {
        // whoever's freshest: two of them, then three, then four
        p.people = wouldGo(w, p.people.length >= 4 || p.people.length < 2 ? 2 : p.people.length + 1);
        return;
      }
      const q = w.people[which];
      if (p.people.includes(which)) p.people = p.people.filter((id) => id !== which);
      else if (q && canGo(w, q) && !q.out && !q.away && p.people.length < 6) p.people = [...p.people, which];
      return;
    }
    case "first":
      if (p.people.includes(which)) p.people = [which, ...p.people.filter((id) => id !== which)];
      return;
    case "to":
      return push(g, GOODS.includes(p.why as Good) ? `town:${p.why}` : "town");
    case "why": {
      const l = whys(w, p.to);
      p.why = which && l.includes(which as For) ? (which as For) : after(l, p.why);
      return;
    }
    case "how":
      p.how = HOWS.some((h) => h.how === which) ? (which as How) : after(HOWS.map((h) => h.how), p.how);
      return;
    case "friend":
      p.friend = couldCome(w, p.to, p.why).find((l) => l.who === which) ?? null;
      ui.pages = [];
      return;
    case "trouble":
      p.trouble = TROUBLES.some((t) => t.trouble === which) ? (which as Trouble) : after(TROUBLES.map((t) => t.trouble), p.trouble);
      return;
    case "with": {
      if (which === "none") return void (p.with = noStores());
      const k = which as Good;
      if (!GOODS.includes(k)) return;
      const room = p.people.length ? reckon(w, p).carry - weigh(p.with) : 40, n = Math.min(HANDFUL[k], Math.floor(w.home.stores[k] - p.with[k]), Math.floor(room / N.heavy[k] + 0.01));
      if (n > 0) p.with[k] += n;
      return;
    }
    case "leave":
      ui.plan = null;
      ui.pages = [];
      look(g, "home");
      return;
    case "send": {
      if (w.parties.length >= MOST_OUT) return;
      const r = reckon(w, { ...p, friend: friendIn(w, p) }), out = r.stop ? null : send(w, { people: p.people, to: { ...p.to, id: p.to.kind === "spot" ? whereName(p) : p.to.id }, why: p.why, how: p.how, trouble: p.trouble, with: p.why === "trade" ? p.with : null, friend: friendIn(w, p) });
      if (!out) return;
      ui.plan = null;
      ui.pages = [];
      look(g, "party", { id: out.id });
      const l = p.why === "raid" ? said.off_raid : p.to.kind === "camp" ? said.off_camp : dayOf(r.due) > dayOf(w.t) ? said.off_far : said.off;
      say(g, out.people[0], capitals(pick(w, l).replaceAll("{when}", clock(r.due))), out.id);
      return;
    }
  }
}
const whereName = (p: Plan) => streetAt(p.to.at[0], p.to.at[1], 160)?.name ?? "";

// ------------------------------------------------------------------------------------------ a longer wall
/** The most wall anybody could hold. */
const LONGEST = 900;
export function stakeStop(w: World, ring: readonly [number, number][]): string | null {
  if (around(ring) > LONGEST) return "Nobody could hold a wall that long.";
  for (const c of Object.values(w.camps)) if (inside(ring, GROUNDS[c.id].middle[0], GROUNDS[c.id].middle[1]) || GROUNDS[c.id].ring.some(([x, y]) => inside(ring, x, y))) return c.met ? `It'd go through ${c.name}.` : "There's something in the way. A wall, somebody else's.";
  for (const p of PLACES) if (!w.places[p.id].mine && w.places[p.id].asleep > 0 && inside(ring, p.middle[0], p.middle[1]) && !inside(w.home.ring, p.middle[0], p.middle[1])) return `${cap(p.called)} would be inside it, and what's asleep in there with it. Clear it first.`;
  return null;
}
const BUILDINGS = Object.values({ ...NEARBY, ...PLACE });
/**
 * Round everything that's been touched. No building's ever cut in half: one the line would have gone through is taken in
 * whole or left outside whole, whichever's nearer, but for the next house along in a row. One with the dead asleep in it
 * is always left outside.
 */
function goingRound(w: World, more: Stakes["more"]): [number, number][] {
  const now = w.home.ring, settled = new Set<string | null>(more.map((m) => m.id)), take = more.map((m) => (m.id ? OUTLINE(m.id) : plot(m.at))), between = take.map((m) => outTo(now, m)), leave: [number, number][][] = [], houses = take.filter((_, i) => more[i].id);
  const all = BUILDINGS.filter((b) => !w.flags[`down:${b.id}`]).map((b) => ({ id: b.id, line: OUTLINE(b.id), at: b.middle })), cut = (n: number) => n > 0.03 && n < 0.97;
  let ring = ringRound(now, take, leave, between);
  for (let k = 0; k < 8; k++) {
    const through = all.filter((b) => !settled.has(b.id) && apart(b.at, onRing(ring, b.at[0], b.at[1])) < 70 && cut(share(ring, b.line)) && !cut(share(now, b.line)));
    if (!through.length) break;
    for (const b of through) {
      settled.add(b.id);
      // the house next door in a row stays next door: the wall goes up against it
      const n = share(ring, b.line), row = houses.some((m) => joined(m, b.line)), full = w.places[b.id]?.asleep > 0 && !w.places[b.id].mine;
      if (!full && n >= (row ? 0.75 : 0.5)) {
        take.push(b.line);
        houses.push(b.line);
      }
      else if (!row || full) leave.push(b.line);
    }
    let next = ringRound(now, take, leave, between);
    // something left outside was the only way through to it: then that comes in too
    if (more.some((m) => !inside(next, m.at[0], m.at[1]))) {
      take.push(...leave.splice(0));
      next = ringRound(now, take, leave, between);
    }
    ring = next;
  }
  return ring;
}
function stake(g: Game, what: string, x: string, y: string) {
  const { w, ui } = g;
  const redo = () => {
    const s = ui.stakes!;
    s.ring = s.more.length ? goingRound(w, s.more) : w.home.ring;
    s.long = newWall(w, s.ring);
  };
  if (what === "leave") {
    ui.stakes = null;
    return void look(g, "home");
  }
  if (!ui.stakes) {
    ui.stakes = { more: [], ring: w.home.ring, long: 0 };
    ui.pages = [];
    ui.plan = null;
    ui.saying = null;
    ui.run = null;
    look(g, "round");
  }
  const s = ui.stakes;
  if (what === "begin") return;
  if (what === "undo") s.more.pop();
  else if (what === "build") {
    if (!s.more.length || stakeStop(w, s.ring)) return;
    const was = w.home.plan;
    w.home.plan = { ring: s.ring, long: s.long };
    if (costOf(w, "long").stop || !start(w, "long")) return void (w.home.plan = was);
    ui.stakes = null;
    look(g, "wall");
    return say(g, bestFor(w, (p) => able(w, p, "strength", "building"))?.id ?? null, pick(w, said.built_long));
  } else if (what === "spot" && Number.isFinite(Number(x)) && Number.isFinite(Number(y))) s.more.push({ id: null, at: [Number(x), Number(y)] });
  else if (buildingOf(what)) {
    const had = s.more.findIndex((m) => m.id === what);
    if (had >= 0) s.more.splice(had, 1);
    else s.more.push({ id: what, at: buildingOf(what).middle });
  } else return;
  if (s.more.length > 24) s.more.shift();
  redo();
}
/** The stretches of a longer wall there'd be to build: all of it that isn't where there's a wall now. */
export function newLines(w: World, ring: readonly [number, number][]): [number, number][][] {
  const out: [number, number][][] = [];
  let on: [number, number][] | null = null;
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(l / 4));
    for (let k = 0; k < n; k++) {
      const at = (q: number): [number, number] => [ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n], [px, py] = at(k + 0.5);
      if (apart([px, py], onRing(w.home.ring, px, py)) <= 9) {
        on = null;
        continue;
      }
      if (!on) out.push((on = [at(k)]));
      on.push(at(k + 1));
    }
  });
  // only the corners matter
  return out.map((l) => l.filter((p, i) => i === 0 || i === l.length - 1 || Math.abs((p[0] - l[i - 1][0]) * (l[i + 1][1] - p[1]) - (p[1] - l[i - 1][1]) * (l[i + 1][0] - p[0])) > 0.01));
}
/** And how many metres that comes to. */
export const newWall = (w: World, ring: readonly [number, number][]) => Math.round(newLines(w, ring).reduce((n, l) => n + l.slice(1).reduce((m, p, i) => m + apart(p, l[i]), 0), 0) / 2);

// ------------------------------------------------------------------------------------------ the table
function table(g: Game, what: string, which: string) {
  const { w, ui } = g, t = w.table;
  if (!t) return;
  const mine = ourSide(w, t) as Record<Good, number>, k = which as Good, much = HANDFUL[k] ?? 1;
  delete t.says;
  const some = (side: "give" | "take", n: number) => {
    const now = Math.max(0, (t[side][k] ?? 0) + n);
    if (now < 1) delete t[side][k];
    else t[side][k] = now;
  };
  switch (what) {
    case "give":
      return some("give", Math.min(much, Math.floor((mine[k] ?? 0) - (t.give[k] ?? 0))));
    case "ungive":
      return some("give", -Math.min(much, t.give[k] ?? 0));
    case "take": {
      const left = Math.floor(spareOf(w, t.camp, k) - (t.take[k] ?? 0)), room = Math.floor((t.room - weigh(t.take)) / N.heavy[k] + 0.01);
      return some("take", Math.max(0, Math.min(much, left, room)));
    }
    case "untake":
      return some("take", -Math.min(much, t.take[k] ?? 0));
    case "key":
      if (w.home.keys.some((q) => q.id === which)) t.keys = t.keys.includes(which) ? t.keys.filter((q) => q !== which) : [...t.keys, which];
      return;
    case "after": {
      const c = w.camps[t.camp], l = t.after ?? [];
      if (wouldSellKey(w, c) && keysOf(c).some((q) => q.id === which)) t.after = l.includes(which) ? l.filter((q) => q !== which) : [...l, which];
      return;
    }
    case "tell": {
      const l = t.told ?? [], x = which as Tell;
      if (tellable(w, t.camp).includes(x)) t.told = l.includes(x) ? l.filter((q) => q !== x) : [...l, x];
      return;
    }
    case "fill": {
      // nothing we've brought would do: what we asked for stays where it is, and they say what would
      const got = fillGap(w, t, mine), any = weigh(got.take) + (got.after?.length ?? 0) > 0;
      if (any) w.table = got;
      if (!any || weighTable(w, got).ratio < 1) w.table!.says = wouldDo(w, t);
      return;
    }
    case "strike":
      if (!strike(w, t)) return;
      w.table = null;
      ui.pages = [];
      return say(g, t.party ? (w.parties.find((p) => p.id === t.party)?.people[0] ?? null) : null, w.camps[t.camp].temper === "machines" ? "Done. It thanked us. Then it thanked us again." : "Done. Everybody shook on it.", t.party ?? undefined);
    case "leave":
      w.table = null;
      ui.pages = [];
      return;
  }
}

// ------------------------------------------------------------------------------------------ a bad night
function siege(g: Game, what: string, which: string) {
  const { w, ui } = g, s = w.siege;
  if (!s?.played) return;
  if (s.done) {
    if (what === "over") {
      const from = s.t;
      over(w);
      ui.run = null;
      ui.moving = null;
      ui.report = { from: from - 0.1, title: "Last night" };
      const n = [...w.news].reverse().find((q) => q.kind === "night");
      if (n) say(g, n.who, n.says);
      ui.told = w.t;
      look(g, "home");
    }
    return;
  }
  switch (what) {
    case "go":
      w.flags.posts = 1;
      ui.run = { kind: "part", from: w.t, till: s.till + 1 };
      return;
    case "hold":
      ui.run = null;
      return;
    case "pick":
      ui.moving = ui.moving === which ? null : which;
      return;
    case "post": {
      const p = ui.moving ? w.people[ui.moving] : null;
      if (p && !p.dead && POSTS.includes(which as Post)) [s.guards[p.id], w.flags.posts] = [which as Post, 1];
      ui.moving = null;
      return;
    }
    case "down":
      if (ui.moving) delete s.guards[ui.moving];
      ui.moving = null;
      return;
    case "guns":
      s.guns = !s.guns;
      return;
    case "back":
      shootEar(w);
      return;
    case "lamps":
      w.home.lit = !w.home.lit;
      w.flags.relight = w.home.lit ? 0 : 1;
      return;
    case "all": {
      if (s.all) return;
      s.all = true;
      for (const p of hands(w)) if (!s.guards[p.id]) s.guards[p.id] = POSTS.reduce((a, b) => (need(w, b) > need(w, a) ? b : a));
      let left = s.hidden ? 0 : Math.floor(w.home.settlers * 0.6) - sum(POSTS.map((p) => s.mates[p]));
      while (left-- > 0) s.mates[POSTS.reduce((a, b) => (need(w, b) > need(w, a) ? b : a))]++;
      return;
    }
    case "hide":
      s.hidden = !s.hidden;
      if (s.hidden) for (const p of POSTS) s.mates[p] = 0;
      return;
    case "lure": {
      if (which === "none" || !POSTS.includes(which as Post)) return void (s.lure = null);
      const p = hands(w).sort((a, b) => stat(w, b, "speed") + stat(w, b, "nerve") * 0.5 - stat(w, a, "speed") - stat(w, a, "nerve") * 0.5)[0];
      if (!p) return;
      s.lure = which as Post;
      s.guards[p.id] = which as Post;
      p.strain = Math.min(100, p.strain + 4);
      s.says.push({ t: w.t, says: `${p.name}'s out on the ${which === "gate" ? "gate" : `${which} side`} with a saucepan.`, bad: false });
      return;
    }
    case "leave":
      s.played = false;
      ui.moving = null;
      ui.run = { kind: "part", from: w.t, till: nextDawn(w.t) };
      return;
  }
}
/** Which stretch wants somebody most. */
function need(w: World, p: Post) {
  const s = w.siege!, up = Object.values(s.guards).filter((q) => q === p).length + s.mates[p] * 0.4;
  return (0.6 + s.on[p] + s.bigs.filter((b) => b.at === p).length * 9 + (p === s.from ? s.coming * 0.1 : 0) + (100 - w.home.wall[p].health) * 0.05) / (1 + up * 1.4);
}

// ------------------------------------------------------------------------------------------ time passing
/** Stop where we are, and say what there is to say. */
export function halt(g: Game) {
  const { w, ui } = g, run = ui.run;
  ui.run = null;
  if (!run) return;
  if (run.kind === "days" && w.t - run.from > 30) {
    ui.report = { from: run.from, title: "While you weren't looking" };
    if (!w.calls.length && !w.over) ui.pages = ["report"];
  }
}
/** Time goes by while the sun's running. Says whether anything that matters changed. */
export function pass(g: Game, hours: number): boolean {
  const { w, ui } = g;
  if (!ui.run) return false;
  if (stopped(w)) {
    halt(g);
    return true;
  }
  g.ahead += hours;
  let did = false;
  while (g.ahead >= STEP && ui.run) {
    g.ahead -= STEP;
    did = true;
    const days = ui.run.kind === "days", was = dayOf(w.t), h = hourOf(w.t);
    if (days && !w.siege && !isDark(w.t) && (h === Math.ceil(light(was).dawn * 2) / 2 + 0.5 || h === 11)) if (h !== 11 || w.parties.length < 1) errands(w, inGame(w));
    step(w, STEP);
    if (days) letGo(w);
    if (stopped(w) || (w.siege?.played && w.siege.done) || w.t >= ui.run.till - 1e-6) {
      g.ahead = 0;
      halt(g);
    }
  }
  if (did && ui.run?.kind !== "days") telling(g);
  return did;
}
/** While the days go by, whatever's small is seen to by whoever's nearest. */
function letGo(w: World) {
  for (let i = 0; i < 6 && w.calls.length; i++) {
    const c = w.calls[0];
    if (!isSmall(w, c)) return;
    const who = c.from && w.people[c.from] ? c.from : null, at = w.news.length, word = seeToIt(w, c);
    // only the ones worth hearing about later
    if (word && w.news.length === at && c.what.length % 3 === 0) w.news.push({ at: w.t, kind: "home", says: `${c.says} ${word.replace(/[.!?]?$/, ".")}`, who });
  }
  if (w.table) dealFor(w);
}
const WORTH: Record<string, number> = { death: 9, warn: 8, story: 7, in: 6, found: 5, camp: 5, life: 5, night: 4, home: 2 };
/** Something's happened that somebody would come and tell you: the weightiest of it goes on the note. */
export function telling(g: Game, l = g.w.news.filter((n) => n.at > g.ui.told + 1e-6)) {
  const { w, ui } = g;
  if (!l.length || w.calls.length) return;
  const top = l.reduce((a, b) => ((WORTH[b.kind] ?? 1) > (WORTH[a.kind] ?? 1) ? b : a)), more = w.news.filter((n) => n.at > ui.report.from + 1e-6).length - 1;
  ui.saying = { who: top.who && w.people[top.who] ? top.who : null, where: top.who && w.people[top.who] ? w.people[top.who].name : "", words: `${top.says}${more > 0 && !ui.run ? ` [${more > 1 ? "There's more" : "And another thing"}|open:report]` : ""}`, at: w.t };
  ui.told = w.t;
}
/** Time goes by at the pace of whoever you're walking with. Says whether the world moved on. */
export function slip(g: Game, hours: number): boolean {
  let did = false;
  g.ahead += hours;
  while (g.ahead >= STEP && !stopped(g.w)) {
    g.ahead -= STEP;
    step(g.w, STEP);
    did = true;
  }
  if (g.ahead > STEP) g.ahead = STEP;
  if (did) telling(g);
  return did;
}
