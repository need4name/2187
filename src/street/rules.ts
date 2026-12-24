// The numbers of the street (src/content/street/rules.json), turned from metres into map units, 2 to the metre.
import data from "../content/street/rules.json";

export const UNITS = 2;
export type Pace = "creep" | "walk" | "run";
export const PACES: Pace[] = ["creep", "walk", "run"];

const u = (metres: number) => metres * UNITS;

export const R = {
  screenSpeed: data.screenSpeed,
  /** seconds of the game's own time in one step */
  tick: data.tick,
  speed: { creep: u(data.speed.creep), walk: u(data.speed.walk), run: u(data.speed.run) } as Record<Pace, number>,
  /** how much slower they go in water */
  wading: data.speed.wading,
  wanders: u(data.speed.wander),
  comes: u(data.speed.after),
  goesBack: u(data.speed.goingBack),
  /** how far each pace carries in the open */
  heard: { creep: u(data.heard.creep), walk: u(data.heard.walk), run: u(data.heard.run) } as Record<Pace, number>,
  /** asleep behind walls they hear only this part of it, measured from their door */
  throughWalls: data.heardThroughWalls,
  /** seconds a stirred nest takes to settle again */
  settles: data.settleAgain,
  /** this close, one of them notices you even if you make no sound */
  bumps: u(data.bumpsInto),
  catches: u(data.catches),
  /** seconds between hearing you and coming */
  startles: data.startles,
  /** seconds it looks about where it last heard you before it gives up */
  givesUp: data.givesUpAfter,
  wanderWithin: u(data.wander.within),
  rests: data.wander.rest as [number, number],
  sight: u(data.sight),
  listens: u(data.listens),
  /** how much of the way ahead the one in front keeps an eye on as they walk */
  looksAhead: u(data.looksAhead),
  tooClose: u(data.tooClose),
  /** how far apart they walk on the string */
  apart: u(data.apart),
  apartRunning: u(data.apartRunning),
  comesOut: data.comesOutEvery,
  /** the dead further off than this stand still until you're nearer: nobody can see them */
  awake: u(data.awakeWithin),
  /** the hour the clock stops at, for now */
  holdsAt: data.holdsAt,
  byDay: {
    // per square map unit
    out: data.byDay.perThousandSquareMetres / 1000 / (UNITS * UNITS),
    centre: data.byDay.inTheCentre / 1000 / (UNITS * UNITS),
    centres: data.byDay.centres.map((c) => ({ x: c.at[0], y: c.at[1], across: u(c.across) })),
    clearOfPeople: u(data.byDay.clearOfThePeople),
    clearOfWay: u(data.byDay.clearOfTheWayTheyCame),
  },
};
