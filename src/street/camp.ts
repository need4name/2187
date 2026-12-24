// Everyone at home (bible 4.2, 14.2): how they are, the sentence that sends some of them out, coming back in by the
// gate, and the day going by while you wait. Pure, like the rest: the game goes in, the game after it comes out.
import scene from "../content/street/bromsgrove.json";
import { findRoute, type Nav } from "../walk/nav";
import { goAlong, lengthOf } from "./lines";
import { R } from "./rules";
import { quiet, type Act, type Camper, type Game, type Plan } from "./state";
import { step, type Person } from "./street";
import { sayAtHome } from "./words";

/** At most this many go out together, until bigger groups are designed. */
export const MOST = 3;
/** Things take longer than they should. */
const CARE = 1.3;

/** The part of the day that comes after an hour: when it starts, and what it's called. */
export const nextPart = (hour: number): [number, string] | null => R.parts.find(([from]) => from > hour + 1e-6) ?? null;

export const canGo = (c: Camper): boolean => c.is === "free" && !c.out;

/** Everyone, as the scene has them. */
export const household = (): Camper[] =>
  scene.home.people.map((p) => {
    const spot = (p.at ?? scene.home.fire) as [number, number], faces = p.left ?? false;
    return { who: p.who, is: p.is as Camper["is"], indoors: p.indoors ?? false, out: false, x: spot[0], y: spot[1], left: faces, walked: 0, moving: false, spot, faces, way: [] };
  });

/** What there is to say at home before anyone has gone. */
export const atFirst = (camp: Camper[]) => (camp.some((c) => c.is === "fever") ? sayAtHome("worse than before") : null);

const route = (nav: Nav, from: { x: number; y: number }, to: readonly [number, number]) => findRoute(nav, from.x, from.y, to[0], to[1])?.pts ?? [from.x, from.y, ...to];

/** Going somewhere: who you'd send unless you say otherwise, the way, and when they'd be back. */
function planFor(g: Game, nav: Nav, id: string): Plan | null {
  const place = scene.places.find((p) => p.id === id), home = g.street.home;
  if (!place || !home) return null;
  const way = route(nav, { x: home.gate[0], y: home.gate[1] }, place.stand as [number, number]);
  const hours = (2 * CARE * lengthOf(way) * R.dayRuns) / R.speed.walk / 3600 + R.searching;
  const able = g.camp.filter(canGo).map((c) => c.who), first = place.goes.filter((w) => able.includes(w));
  return { place: id, who: first.length ? first : able.slice(0, MOST), way, due: g.street.clock + hours };
}

/** They get up from what they were doing, take hold of the string in the order you named them, and are ready to go. */
export function send(g: Game, nav: Nav): Game {
  const { plan } = g;
  if (!plan || plan.who.length === 0) return g;
  const them = plan.who.map((w) => g.camp.find((c) => c.who === w)!), place = scene.places.find((p) => p.id === plan.place)!;
  const people = them.map((c, i): Person => ({ who: c.who, x: c.x, y: c.y, way: i ? route(nav, c, [them[i - 1].x, them[i - 1].y]).slice(2) : [], walked: c.walked, left: c.left, moving: false }));
  return {
    ...g, mode: "still", street: { ...g.street, people },
    camp: g.camp.map((c) => (plan.who.includes(c.who) ? { ...c, out: true, moving: false, way: [] } : c)),
    errand: { place: plan.place, for: place.for, due: plan.due, got: false },
    plan: null, hush: true, hushed: false, abroad: false, string: [], order: null, tags: null, best: null, until: null, ...quiet,
  };
}

/** Everyone who was out is back behind the wall. */
export function cameHome(g: Game, nav: Nav): Game {
  const got = g.errand?.got ?? false, ill = g.camp.some((c) => c.is === "fever");
  const camp = g.camp.map((c): Camper => {
    const p = g.street.people.find((q) => q.who === c.who);
    if (p) return { ...c, out: false, x: p.x, y: p.y, left: p.left, walked: p.walked, moving: false, way: route(nav, p, c.spot).slice(2) };
    return got && c.is === "fever" ? { ...c, is: "better" } : c;
  });
  return {
    ...g, camp, mode: g.street.clock >= R.holdsAt ? "over" : "home",
    street: { ...g.street, people: [] },
    errand: null, order: null, tags: null, best: null, string: [], until: null, abroad: false, sayFor: 0,
    said: g.street.clock >= R.holdsAt ? sayAtHome("evening") : !g.abroad ? atFirst(camp) : got ? sayAtHome(ill ? "better" : "more") : ill ? sayAtHome("no better") : null,
  };
}

/** Something you did while everyone's at home. */
export function actHome(g: Game, nav: Nav, a: Act): Game {
  switch (a.do) {
    case "plan": {
      const plan = g.mode === "home" || g.mode === "planning" ? planFor(g, nav, a.place) : null;
      return plan ? { ...g, mode: "planning", plan, ...quiet } : g;
    }
    case "pick": {
      const who = g.camp.find((c) => c.who === a.who);
      if (!g.plan || !who || !canGo(who)) return g;
      const on = g.plan.who, now = on.includes(a.who) ? on.filter((w) => w !== a.who) : [...on.slice(0, MOST - 1), a.who];
      return { ...g, plan: { ...g.plan, who: now } };
    }
    case "leave":
      return g.mode === "planning" ? { ...g, mode: "home", plan: null, said: atFirst(g.camp), sayFor: 0 } : g;
    case "sun": {
      const until = g.mode === "home" ? nextPart(g.street.clock) : null;
      return until ? { ...g, mode: "passing", until: until[0], ...quiet } : g;
    }
    case "stop":
      return g.mode === "passing" ? { ...g, mode: "home", until: null, said: atFirst(g.camp), sayFor: 0 } : g;
  }
  return g;
}

/** Anyone on their way back to what they were doing gets a little further. */
function settle(camp: Camper[]): Camper[] {
  if (!camp.some((c) => c.way.length || c.moving)) return camp;
  return camp.map((c) => {
    if (!c.way.length) return c.moving ? { ...c, moving: false } : c;
    const to = goAlong(c.x, c.y, c.way, R.speed.walk * R.tick), went = Math.hypot(to.x - c.x, to.y - c.y), there = to.way.length === 0;
    return { ...c, x: to.x, y: to.y, way: to.way, walked: c.walked + went, moving: !there, left: there ? c.faces : to.x < c.x - 0.02 ? true : to.x > c.x + 0.02 ? false : c.left };
  });
}

/** One step with everyone at home: the day goes by, faster than it does on the street, but only while you let it. */
export function tickHome(g: Game, nav: Nav): Game {
  const passing = g.mode === "passing", { street } = step(g.street, nav, null, passing ? R.sun.idleDay : 0);
  const next: Game = { ...g, street, camp: settle(g.camp), steps: g.steps + 1 };
  if (!passing) return next;
  if (street.clock >= R.holdsAt) return { ...next, mode: "over", until: null, said: sayAtHome("evening"), sayFor: 0 };
  return g.until !== null && street.clock >= g.until ? { ...next, mode: "home", until: null, said: atFirst(g.camp), sayFor: 0 } : next;
}
