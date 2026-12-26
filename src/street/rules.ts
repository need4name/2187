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
  /** the day's clock runs this many times faster than that */
  dayRuns: data.dayRunsFaster,
  /** seen from above, sent on by themselves: how many steps go by for one of the street's own */
  fromAbove: { fast: data.fromAbove.fast },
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
  /** asleep on their feet in the shade they hear this part of it */
  asleepHears: data.heardAsleep,
  /** seconds a stirred nest takes to settle again */
  settles: data.settleAgain,
  /** this close, one of them notices you even if you make no sound */
  bumps: u(data.bumpsInto),
  /** and one that's awake may sway this much nearer before anybody can do anything about it */
  sways: u(data.sways),
  catches: u(data.catches),
  /** seconds between hearing you and coming */
  startles: data.startles,
  /** and between waking and coming */
  wakes: data.wakes,
  /** seconds it looks about where it last heard you before it gives up */
  givesUp: data.givesUpAfter,
  wanderWithin: u(data.wander.within),
  rests: data.wander.rest as [number, number],
  sight: u(data.sight),
  /** how far the lookout sees from your wall */
  lookout: u(data.lookout),
  listens: u(data.listens),
  /** how much of the way ahead the one in front keeps an eye on as they walk */
  looksAhead: u(data.looksAhead),
  /** how much room there is between a wall and anybody walking beside it */
  clear: u(data.clearOfWalls),
  tooClose: u(data.tooClose),
  /** how far apart they walk on the string */
  apart: u(data.apart),
  apartRunning: u(data.apartRunning),
  comesOut: data.comesOutEvery,
  /** the dead further off than this stand still until you're nearer: nobody can see them */
  awake: u(data.awakeWithin),
  /** besides going round them */
  tricks: { reach: u(data.tricks.reach), lands: data.tricks.lands.map(u) as [number, number], clear: u(data.tricks.clear), clatter: u(data.tricks.clatter), calls: u(data.tricks.calls), patience: data.tricks.patience, round: u(data.tricks.round), goes: u(data.tricks.goes), looks: data.tricks.looks },
  /** the ones that aren't like the rest */
  kinds: {
    share: { quick: data.kinds.quick.share / 100, big: data.kinds.big.share / 100, ear: data.kinds.ear.share / 100 },
    /** how many times as many of them there are, by the day and by how far things have got */
    many: (day: number, phase: number) => Math.min(1, Math.max(0, (day - data.kinds.from + 1) / (data.kinds.full - data.kinds.from + 1))) * (1 + data.kinds.more * phase),
    quick: { speed: data.kinds.quick.speed, afterDark: data.kinds.quick.afterDark, counts: data.kinds.quick.counts },
    big: { speed: data.kinds.big.speed, counts: data.kinds.big.counts },
    ear: { hears: data.kinds.ear.hears, most: u(data.kinds.ear.most), tells: u(data.kinds.ear.tells) },
  },
  /** and the ones that are out in the sun */
  sun: {
    share: { slow: data.sun.slow.share / 100, walks: data.sun.walks.share / 100, burns: data.sun.burns.share / 100, hunts: data.sun.hunts.share / 100 },
    slow: { slowest: data.sun.slow.slowest, takes: data.sun.slow.takes as [number, number], running: data.sun.slow.running },
    walks: { speed: u(data.sun.walks.speed), within: u(data.sun.walks.within), rests: data.sun.walks.rest as [number, number], givesUp: data.sun.walks.givesUp },
    burns: { speed: data.sun.burns.speed, burst: data.sun.burns.burst, hotter: data.sun.burns.hotter, counts: data.sun.burns.counts },
    hunts: { from: data.sun.hunts.from, speed: data.sun.hunts.speed, hears: data.sun.hunts.hears, givesUp: data.sun.hunts.givesUp, counts: data.sun.hunts.counts },
  },
  byDay: {
    wandering: {
      // per square map unit
      out: data.byDay.wandering.perThousandSquareMetres / 1000 / (UNITS * UNITS),
      centre: data.byDay.wandering.inTheCentre / 1000 / (UNITS * UNITS),
      together: data.byDay.wandering.together,
      within: u(data.byDay.wandering.within),
    },
    asleep: {
      // per map unit of shaded wall
      out: data.byDay.asleep.perHundredMetresOfShade / 100 / UNITS,
      centre: data.byDay.asleep.inTheCentre / 100 / UNITS,
      together: data.byDay.asleep.together,
      apart: data.byDay.asleep.apart.map(u) as [number, number],
      offTheWall: data.byDay.asleep.offTheWall.map(u) as [number, number],
    },
    centres: data.byDay.centres.map((c) => ({ x: c.at[0], y: c.at[1], across: u(c.across) })),
  },
};
