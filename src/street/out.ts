// Being out on the street (bible 4.2, 8.2, 14.2): the clock only runs while your people walk, or while you wait.
// Tap a place and they go. Told to keep quiet, they creep past the dead by themselves when that's enough; when it isn't,
// everything stops and you choose how. It stops again whenever things turn out worse than what you chose.
import scene from "../content/street/bromsgrove.json";
import { alongRoute, findRoute, type Nav } from "../walk/nav";
import { makeWalk } from "../walk/walker";
import { cameHome } from "./camp";
import { keepClear } from "./clear";
import { atHome } from "./home";
import { extend, lengthOf, nearestOn, payOut, upTo } from "./lines";
import { chased, choices, foretell, inSight, lineAhead, near, whoHears, worse, type Hearers } from "./plan";
import { R } from "./rules";
import { PASSING, quiet, type Act, type Game, type Order } from "./state";
import { ears, step, type Going, type Happened, type Street } from "./street";
import { crewOf, inWords, roughly, say, type Said } from "./words";

/** Said about where they are, so it still holds when you point them somewhere else; the rest was about the way they were going. */
const STILL_SO = new Set<Said["line"]>(["asleep", "stirring", "woken", "close", "heard", "woke", "worse", "still"]);
/** Once they're creeping they keep low until the way is clear for this much further than they'd start for. */
const STRAIGHTENS = 1.5;
/** and for at least this many steps, so they aren't up and down all the time. */
const STAYS_LOW = 30;
const AT_THE_DOOR = 3; // map units

/** The way there from where they are now, by the streets (or back along the string), wide of the dead they can see and
 *  the doors they know have some asleep behind them. */
function plan(s: Street, nav: Nav, to: [number, number], back: number[] | null): Going["walk"] | null {
  const lead = s.people[0];
  let way: number[] | null;
  if (back) {
    // pick the string up where they are, and follow it from there
    const from = nearestOn(back, lead.x, lead.y);
    way = extend([lead.x, lead.y], from.x, from.y);
    let along = 0;
    for (let i = 0; i + 3 < back.length; i += 2) {
      along += Math.hypot(back[i + 2] - back[i], back[i + 3] - back[i + 1]);
      if (along > from.at) way = extend(way, back[i + 2], back[i + 3]);
    }
  } else way = findRoute(nav, lead.x, lead.y, to[0], to[1])?.pts ?? null;
  if (!way) return null;
  way = keepClear(nav, way, [
    ...near(s).filter((d) => inSight(s, d)).map((d) => ({ x: d.x, y: d.y, ears: ears(d) })),
    ...s.nests.filter((n) => n.known && n.asleep > 0 && Math.hypot(n.door[0] - lead.x, n.door[1] - lead.y) <= R.sight).map((n) => ({ x: n.door[0], y: n.door[1], ears: R.throughWalls })),
  ]);
  return makeWalk(way, alongRoute(nav, way).slow);
}

const allAsleep = (s: Street, ids: number[]) => near(s).every((d) => d.mood === "asleep" || !ids.includes(d.id));

/** When none of the three paces is any good, whoever's speaking says so, and what else might be. */
function whatNow(s: Street, going: Going, said: Said | null, best: Game["best"]): Said | null {
  const { and: _, ...plain } = said ?? { and: "" };
  const words = said ? (plain as Said) : null;
  if (best) return words;
  if (chased(s)) {
    const after = near(s).filter((d) => d.mood === "after").length;
    return { ...(words ?? say(s.people, "heard", { n: after })), and: say(s.people, "noGood").says };
  }
  const by = whoHears(s, lineAhead(s, going), "creep").dead, n = by.length;
  if (n === 0 || (words && words.line !== "ahead" && words.line !== "sleeping")) return words;
  const no = words ?? say(s.people, "blocked", { n });
  return allAsleep(s, by) ? no : { ...no, and: say(s.people, "mightMove", { n }).says }; // the ones asleep won't
}

/** Everything stops: hang up the three tags for the way that's left. */
function ask(g: Game, nav: Nav, said: Said | null): Game {
  if (!g.order) return { ...g, mode: "still", tags: null, best: null, until: null, said, sayFor: 0 };
  const walk = plan(g.street, nav, g.order.to, g.order.back) ?? g.order.going.walk;
  const going: Going = walk === g.order.going.walk ? g.order.going : { ...g.order.going, walk, at: 0 };
  const three = choices(g.street, nav, going);
  return { ...g, order: { ...g.order, going }, mode: "choosing", ...three, until: null, said: whatNow(g.street, going, said, three.best), sayFor: 0 };
}

const nobody = (h: Hearers) => h.dead.length === 0 && h.nests.length === 0;
/** The next bit of the way for all of them: from the last one to so far past the one in front. */
const nextBit = (s: Street, line: number[], ahead = R.looksAhead) => upTo(line, lengthOf(lineAhead(s, null)) + ahead);

/** Set out for somewhere: straight off if they can do it without being heard, or stop and ask. */
export function setOut(g: Game, nav: Nav, to: [number, number], back: number[] | null, insist = false): Game {
  const walk = plan(g.street, nav, to, back);
  if (!walk || walk.total < 0.5) return g;
  const going: Going = { walk, at: 0, pace: "walk" }, order: Order = { to, back, going, ok: { dead: [], nests: [] }, told: null, insist, low: -STAYS_LOW };
  const next: Game = { ...g, order }, off = (pace: Going["pace"]): Game => ({ ...next, order: { ...order, going: { ...going, pace } }, mode: "walking", tags: null, best: null, ...quiet });
  if (!insist && !chased(g.street)) {
    const line = lineAhead(g.street, going), first = nextBit(g.street, line);
    if (nobody(whoHears(g.street, line, "walk"))) return off("walk");
    if (g.hush && nobody(whoHears(g.street, first, "walk"))) return off("walk");
    if (g.hush && nobody(whoHears(g.street, first, "creep"))) return off("creep");
  }
  return ask(next, nav, g.said && STILL_SO.has(g.said.line) ? g.said : null);
}

/** Back the way they came: through the others, along the string, and in to the fire. */
function goHome(g: Game, nav: Nav): Game {
  const { home, people } = g.street;
  if (people.every((p) => atHome(home, p.x, p.y))) return cameHome(g, nav);
  const line = [...g.string, ...lineAhead(g.street, null)], back: number[] = [];
  for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
  if (home) back.push(...(findRoute(nav, back[back.length - 2], back[back.length - 1], ...home.fire)?.pts.slice(2) ?? []));
  return setOut(g, nav, [back[back.length - 2], back[back.length - 1]], back);
}

const standAt = (id: string) => scene.places.find((p) => p.id === id)!.stand as [number, number];
const beside = (g: Game, [x, y]: [number, number]) => Math.hypot(g.street.people[0].x - x, g.street.people[0].y - y) < AT_THE_DOOR;
/** They've come to the door of the place they were sent to, with nothing after them. */
const atDoor = (g: Game) => g.errand !== null && !g.errand.got && !chased(g.street) && beside(g, standAt(g.errand.place));
const askToGoIn = (g: Game): Game => ({ ...g, mode: "door", order: null, tags: null, best: null, until: null, said: say(g.street.people, "door"), sayFor: 0 });

/** Something you did while some of them are out. */
export function actOut(g: Game, nav: Nav, a: Act): Game {
  switch (a.do) {
    case "tap":
    case "ask": {
      if (g.errand && atDoor(g) && Math.hypot(a.x - standAt(g.errand.place)[0], a.y - standAt(g.errand.place)[1]) < 0.5) return askToGoIn(g);
      return setOut({ ...g, until: null }, nav, [a.x, a.y], null, a.do === "ask");
    }
    case "home":
      return goHome({ ...g, until: null }, nav);
    case "sun": {
      // carry on with what they were sent to do
      if (g.mode !== "still" && g.mode !== "door") return g;
      if (!g.errand) return g;
      const until = R.parts.find(([from]) => from > g.street.clock + 1e-6)?.[0] ?? null;
      if (g.errand.got) return goHome({ ...g, until }, nav);
      return atDoor(g) ? askToGoIn(g) : setOut({ ...g, until }, nav, standAt(g.errand.place), null);
    }
    case "in": {
      if (g.mode !== "door" || !g.errand) return g;
      const s = g.street;
      return { ...g, mode: "still", street: { ...s, clock: Math.min(Math.max(R.holdsAt, s.clock), s.clock + R.searching) }, errand: { ...g.errand, got: true }, said: { line: "inside", who: null, says: say(s.people, "inside").says }, sayFor: 0 };
    }
    case "choose": {
      if (g.mode !== "choosing" && !(g.mode === "waiting" && g.order)) return g;
      const order = g.order!, going = { ...order.going, pace: a.pace };
      const ok = whoHears(g.street, lineAhead(g.street, going), a.pace);
      const told = chased(g.street) ? foretell(g.street, nav, going, a.pace).fate : null;
      return { ...g, order: { ...order, going, ok, told }, hush: told ? g.hush : a.pace === "creep", mode: "walking", tags: null, best: null, ...quiet };
    }
    case "wait":
      if (g.mode === "walking" || g.mode === "waiting") return g;
      return { ...g, mode: "waiting", ...quiet, close: closeBy(g.street) };
    case "stop":
      if (g.mode === "walking") return { ...g, mode: "still", order: null, tags: null, best: null, until: null, ...quiet };
      if (g.mode === "waiting") return ask(g, nav, null);
      return g;
    case "leave":
      return g.mode === "door" ? { ...g, mode: "still", ...quiet } : g;
  }
  return g;
}

/** The ones that have wandered close to your people without noticing them. */
function closeBy(s: Street): number[] {
  const out = s.people.filter((p) => !atHome(s.home, p.x, p.y));
  return near(s).filter((d) => (d.mood === "wandering" || d.mood === "back") && !d.inside && out.some((p) => Math.hypot(p.x - d.x, p.y - d.y) < R.tooClose)).map((d) => d.id);
}

/** The one who listens hears a nest your people didn't know about. */
function listen(g: Game): { street: Street; said: Said } | null {
  const { people, nests } = g.street, ear = people[people.length - 1];
  const i = nests.findIndex((n) => !n.known && n.asleep > 0 && Math.hypot(n.door[0] - ear.x, n.door[1] - ear.y) <= R.listens);
  if (i < 0) return null;
  const n = nests[i];
  return { street: { ...g.street, nests: nests.map((o, j) => (j === i ? { ...o, known: true } : o)) }, said: say(people, "asleep", { in: n.called, count: roughly(n.asleep) }) };
}

/** Take in what the one who listens hears, and stop to say so. */
export function hearNests(g: Game, nav: Nav): Game {
  const heard = listen(g);
  if (!heard) return g;
  return ask({ ...g, street: heard.street }, nav, heard.said);
}

/** One step of the clock while some of them are out. Nothing moves unless they're walking or you're waiting. */
export function tickOut(g: Game, nav: Nav): Game {
  const before = g.street, hunted = chased(before);
  let order = g.order, hushed = false;

  if (g.mode === "walking" && order) {
    let line = lineAhead(before, order.going);
    if (!hunted) {
      // past the danger they straighten up and walk again
      if (order.going.pace !== "walk" && !order.insist && g.steps - order.low >= STAYS_LOW) {
        const any = whoHears(before, g.hush ? nextBit(before, line, R.looksAhead * STRAIGHTENS) : line, "walk");
        if (nobody(any)) order = { ...order, going: { ...order.going, pace: "walk" }, ok: any, told: null };
      }
      // would someone hear them soon who you haven't said may?
      const ok = order.ok, others = (h: Hearers): Hearers => ({ dead: h.dead.filter((id) => !ok.dead.includes(id)), nests: h.nests.filter((i) => !ok.nests.includes(i)) });
      const soon = (l: number[], pace: Going["pace"]) => others(whoHears(before, nextBit(before, l), pace));
      let h = soon(line, order.going.pace);
      if (!nobody(h)) {
        // they go wide of them if there's room, and quietly if that's enough; if it isn't, they stop before it happens
        const walk = plan(before, nav, order.to, order.back);
        if (walk) {
          order = { ...order, going: { ...order.going, walk, at: 0 } };
          line = lineAhead(before, order.going);
          h = soon(line, order.going.pace);
        }
        if (!nobody(h) && g.hush && !order.insist && order.going.pace !== "creep" && nobody(soon(line, "creep"))) {
          order = { ...order, going: { ...order.going, pace: "creep" }, low: g.steps };
          h = { dead: [], nests: [] };
          hushed = true;
        }
        if (h.dead.length > 0) {
          const behind = lineAhead(before, null), close = near(before).some((d) => d.mood !== "asleep" && h.dead.includes(d.id) && nearestOn(behind, d.x, d.y).d <= R.heard[order!.going.pace]);
          return ask({ ...g, order }, nav, close ? say(before.people, "close") : say(before.people, allAsleep(before, h.dead) ? "sleeping" : "ahead", { n: h.dead.length, count: inWords(h.dead.length) }));
        }
        if (h.nests.length > 0) return ask({ ...g, order }, nav, null);
      }
    } else if (order.told && g.steps % 20 === 0) {
      const now = foretell(before, nav, order.going, order.going.pace).fate;
      if (worse(now, order.told)) return ask({ ...g, order }, nav, say(before.people, "worse"));
    }
  }

  const going = g.mode === "walking" ? order!.going : null;
  const { street, at, happened } = step(before, nav, going);
  const { home, people } = street, last = people[people.length - 1], inside = people.map((p) => atHome(home, p.x, p.y));
  const sayFor = Math.max(0, g.sayFor - 1);
  let next: Game = {
    ...g,
    street,
    steps: g.steps + 1,
    abroad: g.abroad || inside.includes(false),
    // the string is tied to the gate, and pays out behind the last of them
    string: !last.moving ? g.string : g.string.length > 0 ? payOut(g.string, last.x, last.y) : inside[people.length - 1] || !home ? [] : [...home.gate, last.x, last.y],
    order: order && going ? { ...order, going: { ...going, at } } : order,
    ...(g.sayFor > 0 && sayFor === 0 ? quiet : { sayFor }),
  };
  // the first time they go quietly by themselves, whoever leads says so
  if (hushed && !g.said && !g.hushed) next = { ...next, hushed: true, said: say(people, "quiet"), sayFor: PASSING };
  if (next.abroad && !inside.includes(false)) return cameHome(next, nav);
  const there = going !== null && at >= going.walk.total - 1e-6;
  if (there) next = { ...next, order: null };

  const of = <K extends Happened["is"]>(is: K) => happened.filter((h): h is Extract<Happened, { is: K }> => h.is === is);
  const [caught] = of("caught");
  if (caught) {
    const who = people[caught.who].who;
    return { ...next, mode: "caught", order: null, tags: null, best: null, until: null, said: say(people, "caught", { who: crewOf(who).name, not: who }), sayFor: 0 };
  }
  const heard = of("heard"), [woken] = of("woken"), [stirred] = of("stirred"), lost = of("lost");
  const nest = woken ?? stirred;
  const nestSaid = nest ? say(people, woken ? "woken" : "stirring", { in: street.nests[nest.nest].called }) : null;
  if (!hunted) {
    if (woken) return ask(next, nav, nestSaid);
    if (heard.length > 0) return ask(next, nav, say(people, heard.every((h) => h.woke) ? "woke" : "heard", { n: heard.length }));
    if (stirred) return ask(next, nav, nestSaid);
  } else {
    if (nestSaid) next = { ...next, said: nestSaid, sayFor: PASSING };
    if (lost.length > 0 && !chased(street)) next = { ...next, said: say(people, "lost", { n: lost.length }), sayFor: PASSING };
  }
  if (there) {
    if (atDoor(next)) return askToGoIn(next);
    const after = near(street).filter((d) => d.mood === "after").length;
    return hearNests({ ...next, mode: "still", tags: null, best: null, until: null, ...(after > 0 ? { said: say(people, "still", { n: after }), sayFor: 0 } : {}) }, nav);
  }
  if (g.mode === "waiting") {
    const close = closeBy(street);
    if (close.some((id) => !g.close.includes(id))) return ask(next, nav, say(people, "close"));
    next = { ...next, close };
    if (next.order && next.steps % 5 === 0) next = { ...next, ...choices(street, nav, next.order.going) };
  }
  if (chased(street)) return next;
  // the part of the day you let run is over
  if (next.until !== null && street.clock >= next.until) next = { ...next, mode: "still", order: null, tags: null, best: null, until: null };
  return hearNests(next, nav);
}
