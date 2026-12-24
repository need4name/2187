// Setting the scene: your people, the nests and the dead where src/content/street says, and the rest of the town's dead
// over its streets from the seed (scatter.ts). The same seed always gives the same town.
import opening from "../content/street/bromsgrove.json";
import { hashSeed, makeRng } from "../lineage/rng";
import { findRoute, nearest, type Nav } from "../walk/nav";
import { atFirst, household } from "./camp";
import { hearNests, type Game } from "./game";
import { atHome, HOME } from "./home";
import { extend } from "./lines";
import { R } from "./rules";
import { scatter, type Placed } from "./scatter";
import { sortOut, type Dead, type Nest, type Person } from "./street";

/** The three ways a wanderer walks, in the order their pictures are kept (src/art/figures.ts). */
export const WALKS = ["shamble", "drag", "lurch"];

interface PlacedInScene { at: number[]; rags: number; left: boolean; asleep?: boolean; walks?: string; hair?: number; goesIn?: string }
interface Scene {
  seed: number;
  clock: number;
  nests: { id: string; called: string; door: number[]; asleep: number; known: boolean }[];
  dead: PlacedInScene[];
}

function standing(id: number, seed: number, p: Placed, goesIn = -1): Dead {
  const dice = hashSeed(seed, `dead:${id}`);
  return {
    id, x: p.x, y: p.y, walks: p.walks, rags: p.rags, hair: p.hair, left: p.left, mood: goesIn >= 0 ? "back" : p.asleep ? "asleep" : "wandering", nest: goesIn, inside: false,
    wait: p.asleep ? 0 : makeRng(dice).next() * R.rests[1], spot: [p.x, p.y], goal: null, heard: [p.x, p.y], quiet: 0, path: [], aim: null, dice, walked: 0,
  };
}

const nestsOf = (scene: Scene): Nest[] => scene.nests.map((n) => ({ id: n.id, called: n.called, door: n.door as [number, number], asleep: n.asleep, known: n.known, stirring: 0 }));

/** The dead: those placed by hand, then the others. */
function deadOf(scene: Scene, others: Placed[]): Dead[] {
  const byHand = scene.dead.map((d, i) => standing(i, scene.seed, { x: d.at[0], y: d.at[1], asleep: d.asleep ?? false, walks: Math.max(0, WALKS.indexOf(d.walks ?? "")), rags: d.rags, hair: d.hair ?? 0, left: d.left }, d.goesIn ? scene.nests.findIndex((n) => n.id === d.goesIn) : -1));
  return [...byHand, ...others.map((p, i) => standing(byHand.length + i, scene.seed, p))];
}

const NOTHING_YET = { plan: null, errand: null, order: null, hush: false, hushed: false, tags: null, best: null, sayFor: 0, steps: 0, close: [], until: null, abroad: false };

/** First light at your camp, and everyone's in. */
export function openingScene(nav: Nav): Game {
  const keepOff = opening.others.keepOff, area = nav.comp[nearest(nav, HOME.gate[0], HOME.gate[1])!.t];
  const others = scatter(nav.theirs ?? nav, opening.seed, area, (x, y) => atHome(HOME, x, y) || keepOff.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 < r * r));
  const dead = deadOf(opening, others), camp = household();
  const street = sortOut({ clock: opening.clock, people: [], dead, away: [], sorted: null, nests: nestsOf(opening), nextId: dead.length, home: HOME });
  return { ...NOTHING_YET, mode: "home", camp, stores: opening.home.stores, said: atFirst(camp), string: [], street };
}

/** Some of them already out on foot, with nowhere to call home: for trying the street's rules by themselves. */
export function outOnFoot(nav: Nav, scene: Scene & { home: number[]; cameBy: number[][]; people: { who: string; at: number[] }[] }): Game {
  const at = scene.people.map((p) => p.at as [number, number]);
  const people: Person[] = scene.people.map((p, i) => ({ who: p.who, x: at[i][0], y: at[i][1], way: i > 0 ? [...at[i - 1]] : [], walked: 0, left: false, moving: false }));
  // the way they came, from home to the last of them
  let string = [...scene.home];
  for (const [x, y] of [...scene.cameBy, at[at.length - 1]]) {
    const leg = findRoute(nav, string[string.length - 2], string[string.length - 1], x, y)!;
    for (let i = 2; i < leg.pts.length; i += 2) string = extend(string, leg.pts[i], leg.pts[i + 1]);
  }
  const dead = deadOf(scene, []);
  return hearNests({ ...NOTHING_YET, mode: "still", camp: [], stores: opening.home.stores, said: null, string, abroad: true, street: { clock: scene.clock, people, dead, away: [], sorted: null, nests: nestsOf(scene), nextId: dead.length, home: null } }, nav);
}
