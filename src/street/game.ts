// Being out on the street (bible 4.2, 8.2, 14.2): the clock only runs while your people walk, or while you wait.
// Tap a place and they go. When someone might hear, everything stops and you choose how; it stops again whenever
// things turn out worse than what you chose. Pure: the game and what you did go in, the game after it comes out.
import { alongRoute, findRoute, type Nav } from "../walk/nav";
import { makeWalk } from "../walk/walker";
import { keepClear } from "./clear";
import { extend, lengthOf, nearestOn, payOut, upTo } from "./lines";
import { chased, choices, foretell, inSight, lineAhead, whoHears, worse, type Fate, type Tag } from "./plan";
import { R, type Pace } from "./rules";
import { step, type Going, type Happened, type Street } from "./street";
import { crewOf, inWords, roughly, say, type Said } from "./words";

export type Mode =
  | "still" // standing; the clock waits
  | "choosing" // a way is marked out; creep, walk or run?
  | "walking"
  | "waiting" // standing while time goes by
  | "caught";

export interface Order {
  /** where they're bound for */
  to: [number, number];
  /** going home: the way they came, to be followed back; otherwise they find their own way */
  back: number[] | null;
  going: Going;
  /** the ones you chose to be heard by */
  ok: { dead: number[]; nests: number[] };
  /** when chased: how the tag said it would end */
  told: Fate | null;
  /** you asked for this pace on a clear street, so they keep to it */
  insist: boolean;
}

export interface Game {
  street: Street;
  mode: Mode;
  order: Order | null;
  tags: Tag[] | null;
  best: Pace | null;
  said: Said | null;
  /** steps left before what was said is taken down again; 0 = it stays until you do something */
  sayFor: number;
  /** the way they came: the string back home */
  string: number[];
  /** how many steps have gone by */
  steps: number;
  /** the ones already close by when you started to wait */
  close: number[];
}

export type Act =
  | { do: "tap"; x: number; y: number }
  | { do: "ask"; x: number; y: number } // a long press: choose the pace even on a clear street
  | { do: "choose"; pace: Pace }
  | { do: "wait" }
  | { do: "stop" }
  | { do: "home" }
  | { do: "again" };

const quiet = { said: null, sayFor: 0 };
/** Said about where they are, so it still holds when you point them somewhere else; the rest was about the way they were going. */
const STILL_SO = new Set<Said["line"]>(["asleep", "stirring", "woken", "close", "heard", "worse", "still"]);
const PASSING = 100; // steps something said in passing stays up: five seconds on screen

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
    ...s.dead.filter((d) => inSight(s, d)).map((d) => ({ x: d.x, y: d.y, ears: 1 })),
    ...s.nests.filter((n) => n.known && n.asleep > 0 && Math.hypot(n.door[0] - lead.x, n.door[1] - lead.y) <= R.sight).map((n) => ({ x: n.door[0], y: n.door[1], ears: R.throughWalls })),
  ]);
  return makeWalk(way, alongRoute(nav, way).slow);
}

/** When none of the three paces is any good, whoever's speaking says so, and what else might be. */
function whatNow(s: Street, going: Going, said: Said | null, best: Pace | null): Said | null {
  const { and: _, ...plain } = said ?? { and: "" };
  const words = said ? (plain as Said) : null;
  if (best) return words;
  if (chased(s)) {
    const after = s.dead.filter((d) => d.mood === "after").length;
    return { ...(words ?? say(s.people, "heard", { n: after })), and: say(s.people, "noGood").says };
  }
  const n = whoHears(s, lineAhead(s, going), "creep").dead.length;
  if (n === 0 || (words && words.line !== "ahead")) return words;
  return { ...(words ?? say(s.people, "blocked", { n })), and: say(s.people, "mightMove", { n }).says };
}

/** Everything stops: hang up the three tags for the way that's left. */
function ask(g: Game, nav: Nav, said: Said | null): Game {
  if (!g.order) return { ...g, mode: "still", tags: null, best: null, said, sayFor: 0 };
  const walk = plan(g.street, nav, g.order.to, g.order.back) ?? g.order.going.walk;
  const going: Going = walk === g.order.going.walk ? g.order.going : { ...g.order.going, walk, at: 0 };
  const three = choices(g.street, nav, going);
  return { ...g, order: { ...g.order, going }, mode: "choosing", ...three, said: whatNow(g.street, going, said, three.best), sayFor: 0 };
}

const nobody = (h: { dead: number[]; nests: number[] }) => h.dead.length === 0 && h.nests.length === 0;

/** Set out for somewhere: straight off at a walk if nobody would hear it, or stop and ask. */
function setOut(g: Game, nav: Nav, to: [number, number], back: number[] | null, insist: boolean): Game {
  const walk = plan(g.street, nav, to, back);
  if (!walk || walk.total < 0.5) return g;
  const going: Going = { walk, at: 0, pace: "walk" };
  const next: Game = { ...g, order: { to, back, going, ok: { dead: [], nests: [] }, told: null, insist } };
  if (insist || chased(g.street) || !nobody(whoHears(g.street, lineAhead(g.street, going), "walk"))) return ask(next, nav, g.said && STILL_SO.has(g.said.line) ? g.said : null);
  return { ...next, mode: "walking", tags: null, best: null, ...quiet };
}

export function act(g: Game, nav: Nav, a: Act, fresh: () => Game): Game {
  if (a.do === "again") return fresh();
  if (g.mode === "caught") return g;
  switch (a.do) {
    case "tap":
    case "ask":
      return setOut(g, nav, [a.x, a.y], null, a.do === "ask");
    case "home": {
      // back the way they came: through the others, then along the string
      const line = [...g.string, ...lineAhead(g.street, null)], back: number[] = [];
      for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
      return setOut(g, nav, [g.string[0], g.string[1]], back, false);
    }
    case "choose": {
      if (g.mode !== "choosing" && !(g.mode === "waiting" && g.order)) return g;
      const order = g.order!, going = { ...order.going, pace: a.pace };
      const ok = whoHears(g.street, lineAhead(g.street, going), a.pace);
      const told = chased(g.street) ? foretell(g.street, nav, going, a.pace).fate : null;
      return { ...g, order: { ...order, going, ok, told }, mode: "walking", tags: null, best: null, ...quiet };
    }
    case "wait":
      if (g.mode === "walking" || g.mode === "waiting") return g;
      return { ...g, mode: "waiting", ...quiet, close: closeBy(g.street) };
    case "stop":
      if (g.mode === "walking") return { ...g, mode: "still", order: null, tags: null, best: null, ...quiet };
      if (g.mode === "waiting") return ask(g, nav, null);
      return g;
  }
}

/** The ones that have wandered close to your people without noticing them. */
function closeBy(s: Street): number[] {
  return s.dead.filter((d) => d.mood !== "after" && !d.inside && s.people.some((p) => Math.hypot(p.x - d.x, p.y - d.y) < R.tooClose)).map((d) => d.id);
}

/** The one who listens hears a nest your people didn't know about. */
function listen(g: Game): { street: Street; said: Said } | null {
  const { people, nests } = g.street;
  const ear = people.find((p) => crewOf(p.who).job === "listens");
  if (!ear) return null;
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

/** One step of the clock. Nothing moves unless they're walking or you're waiting. */
export function tick(g: Game, nav: Nav): Game {
  if (g.mode !== "walking" && g.mode !== "waiting") return g;
  const before = g.street, hunted = chased(before);
  let order = g.order;

  if (g.mode === "walking" && order) {
    let line = lineAhead(before, order.going);
    if (!hunted) {
      // past the danger they straighten up and walk again
      if (order.going.pace !== "walk" && !order.insist) {
        const any = whoHears(before, line, "walk");
        if (nobody(any)) order = { ...order, going: { ...order.going, pace: "walk" }, ok: any, told: null };
      }
      // would someone hear them soon who you haven't said may?
      const ok = order.ok, others = (h: { dead: number[]; nests: number[] }) => ({ dead: h.dead.filter((id) => !ok.dead.includes(id)), nests: h.nests.filter((i) => !ok.nests.includes(i)) });
      const soon = (l: number[]) => others(whoHears(before, upTo(l, lengthOf(lineAhead(before, null)) + R.looksAhead), order!.going.pace));
      let h = soon(line);
      if (!nobody(h)) {
        // they go wide of them if there's room; if there isn't, they stop before it happens
        const walk = plan(before, nav, order.to, order.back);
        if (walk) {
          order = { ...order, going: { ...order.going, walk, at: 0 } };
          line = lineAhead(before, order.going);
          h = soon(line);
        }
        if (h.dead.length > 0) {
          const behind = lineAhead(before, null), beside = before.dead.some((d) => h.dead.includes(d.id) && nearestOn(behind, d.x, d.y).d <= R.heard[order!.going.pace]);
          return ask({ ...g, order }, nav, beside ? say(before.people, "close") : say(before.people, "ahead", { n: h.dead.length, count: inWords(h.dead.length) }));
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
  const last = street.people[street.people.length - 1];
  const sayFor = Math.max(0, g.sayFor - 1);
  let next: Game = {
    ...g,
    street,
    steps: g.steps + 1,
    string: last.moving ? payOut(g.string, last.x, last.y) : g.string,
    order: order && going ? { ...order, going: { ...going, at } } : order,
    ...(g.sayFor > 0 && sayFor === 0 ? quiet : { sayFor }),
  };
  const there = going !== null && at >= going.walk.total - 1e-6;
  if (there) next = { ...next, order: null };

  const of = <K extends Happened["is"]>(is: K) => happened.filter((h): h is Extract<Happened, { is: K }> => h.is === is);
  const [caught] = of("caught");
  if (caught) {
    const who = street.people[caught.who].who;
    return { ...next, mode: "caught", order: null, tags: null, best: null, said: say(street.people, "caught", { who: crewOf(who).name, not: who }), sayFor: 0 };
  }
  const heard = of("heard"), [woken] = of("woken"), [stirred] = of("stirred"), lost = of("lost");
  const nest = woken ?? stirred;
  const nestSaid = nest ? say(street.people, woken ? "woken" : "stirring", { in: street.nests[nest.nest].called }) : null;
  if (!hunted) {
    if (woken) return ask(next, nav, nestSaid);
    if (heard.length > 0) return ask(next, nav, say(street.people, "heard", { n: heard.length }));
    if (stirred) return ask(next, nav, nestSaid);
  } else {
    if (nestSaid) next = { ...next, said: nestSaid, sayFor: PASSING };
    if (lost.length > 0 && !chased(street)) next = { ...next, said: say(street.people, "lost", { n: lost.length }), sayFor: PASSING };
  }
  if (there) {
    const after = street.dead.filter((d) => d.mood === "after").length;
    return hearNests({ ...next, mode: "still", tags: null, best: null, ...(after > 0 ? { said: say(street.people, "still", { n: after }), sayFor: 0 } : {}) }, nav);
  }
  if (g.mode === "waiting") {
    const close = closeBy(street);
    if (close.some((id) => !g.close.includes(id))) return ask(next, nav, say(street.people, "close"));
    next = { ...next, close };
    if (next.order && next.steps % 5 === 0) next = { ...next, ...choices(street, nav, next.order.going) };
  }
  return chased(street) ? next : hearNests(next, nav);
}

/** Is it in the circle your people can see? The screen draws nothing alive outside it. */
export const seen = inSight;
