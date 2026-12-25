// Your camp (bible 14.2, 7.7): the wall round the old church and its gate. Inside, your people can't be heard or got
// at, and somebody always keeps a lookout from the wall.
import scene from "../content/street/bromsgrove.json";
import { along, cut, parts, shutOut, type P } from "../walk/cut";
import { buildNav, type Ground, type Nav } from "../walk/nav";
import { R } from "./rules";

export interface Home {
  /** the wall's line, all the way round */
  ring: readonly P[];
  /** the middle of the yard: what the lookout sees is measured from here */
  middle: P;
  gate: P;
  /** the fire in the yard: where they make for when they come in */
  fire: P;
  /** how far the lookout sees, if it isn't as far as usual */
  far?: number;
}

/** The wall as it's drawn: three units of top and four of face, hanging down the map from its line (art/ui/home_at_dawn.png). */
export const WALL = { top: 3, face: 4, gate: 9 };

const { ring, middle, gate, fire } = scene.home as unknown as Home;
export const HOME: Home = { ring, middle, gate, fire };
/** The wall's line, end to end, with the gateway left out; and the gateway's. */
export const LINES = parts(ring, gate, WALL.gate);

/** Is this place inside the wall? */
export function atHome(home: Home | null, x: number, y: number): boolean {
  if (!home) return false;
  let c = false;
  for (let i = 0, j = home.ring.length - 1; i < home.ring.length; j = i++) {
    const [ax, ay] = home.ring[i], [bx, by] = home.ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
  }
  return c;
}

/** How far off the lookout can see, in this weather: always as far as the wall. */
export const lookout = (sees: number) => Math.max(112, R.lookout * sees);
/** Can the lookout see this place? */
export const fromTheWall = (home: Home | null, x: number, y: number): boolean => home !== null && (x - home.middle[0]) ** 2 + (y - home.middle[1]) ** 2 <= (home.far ?? R.lookout) ** 2;

/** The parts of a line that lie outside the wall, where somebody walking it can be heard. */
export function outside(home: Home | null, line: number[]): number[][] {
  if (!home) return [line];
  const out: number[][] = [];
  let x = line[0], y = line[1], safe = atHome(home, x, y), way = safe ? [] : [x, y];
  for (let i = 2; i + 1 < line.length; i += 2) {
    const nx = line[i], ny = line[i + 1], next = atHome(home, nx, ny);
    if (next !== safe) {
      // it crosses the wall's line here: half way there, and half of that…
      let a = 0, b = 1;
      for (let k = 0; k < 12; k++) {
        const m = (a + b) / 2;
        if (atHome(home, x + (nx - x) * m, y + (ny - y) * m) === safe) a = m;
        else b = m;
      }
      way.push(x + (nx - x) * a, y + (ny - y) * a);
      if (safe) way = way.slice(-2);
      else {
        out.push(way);
        way = [];
      }
      safe = next;
    }
    if (!safe) way.push(nx, ny);
    [x, y] = [nx, ny];
  }
  if (way.length) out.push(way);
  return out;
}

/** The walking map with your wall built on it. */
export function withHome(ground: Ground): Nav {
  const deep = WALL.top + WALL.face, built = cut(ground, along(LINES.wall, deep, R.clear), along(LINES.gate, deep, 0));
  const nav = buildNav(built.ground);
  nav.theirs = shutOut(nav, built.gate);
  return nav;
}
