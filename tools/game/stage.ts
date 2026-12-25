// The whole running game without a screen, for the test players and for trying things out by hand.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { newGame } from "../../src/game/acts";
import { Crowd } from "../../src/game/crowd";
import { Running } from "../../src/game/run";
import { Town } from "../../src/game/town";
import { readMap, type RawMap } from "../../src/map/mapData";
import { GROUNDS } from "../../src/world/content";
import { inside } from "../../src/world/land";
import { newWorld } from "../../src/world/start";
import type { World } from "../../src/world/types";

const at = (name: string) => new URL(`../../public/maps/${name}`, import.meta.url);
export const map = readMap(JSON.parse(readFileSync(at("marlbrook.json"), "utf8")) as RawMap);
const bytes = gunzipSync(readFileSync(at("marlbrook.nav.gz")));

export function stage(seed = 4, w: World = newWorld({ seed, hard: 1, chipped: true })): Running {
  const town = new Town(bytes, Object.values(GROUNDS));
  town.raise(w.home);
  const crowd = new Crowd(town.theirs, seed, town.areaAt(w.home.gate[0], w.home.gate[1]), (x, y) => inside(w.home.ring, x, y) || Object.values(GROUNDS).some((g) => inside(g.ring, x, y)));
  return new Running(newGame(w), town, crowd, map);
}
