// Setting the scene: your people, the nests and the dead where src/content/street says, and the rest of the town's
// wanderers scattered over its streets from the seed, more of them where the shops are. The same seed always gives
// the same town.
import scene from "../content/street/bromsgrove.json";
import { fork, hashSeed, makeRng } from "../lineage/rng";
import { findRoute, Kind, nearest, type Nav } from "../walk/nav";
import { hearNests, type Game } from "./game";
import { extend, nearestOn } from "./lines";
import { R } from "./rules";
import type { Dead, Nest, Person } from "./street";

/** The three ways a wanderer walks, in the order their pictures are kept (src/art/figures.ts). */
export const WALKS = ["shamble", "drag", "lurch"];

type Placed = Pick<Dead, "x" | "y" | "walks" | "rags" | "hair" | "left">;

function wanderer(id: number, seed: number, p: Placed): Dead {
  const dice = hashSeed(seed, `dead:${id}`);
  return { ...p, id, mood: "wandering", nest: -1, inside: false, wait: makeRng(dice).next() * R.rests[1], spot: [p.x, p.y], goal: null, heard: [p.x, p.y], quiet: 0, path: [], dice, walked: 0 };
}

/** The town's other wanderers: on the streets only, and none where the scene keeps the way clear. */
export function scatter(nav: Nav, seed: number, clear: { people: [number, number][]; way: number[] }): Placed[] {
  const rng = fork(seed, "wanderers");
  const { tri, vx, vy, kind, comp } = nav;
  const area = comp[nearest(nav, clear.people[0][0], clear.people[0][1])!.t];
  const out: Placed[] = [];
  for (let t = 0; t < nav.nt; t++) {
    if (kind[t] !== Kind.Street || comp[t] !== area) continue;
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
    const size = Math.abs((vx[b] - vx[a]) * (vy[c] - vy[a]) - (vy[b] - vy[a]) * (vx[c] - vx[a])) / 2;
    const mx = (vx[a] + vx[b] + vx[c]) / 3, my = (vy[a] + vy[b] + vy[c]) / 3;
    const central = R.byDay.centres.some((o) => Math.hypot(mx - o.x, my - o.y) < o.across / 2);
    const n = Math.floor(size * (central ? R.byDay.centre : R.byDay.out) + rng.next());
    for (let k = 0; k < n; k++) {
      let u = rng.next(), v = rng.next();
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const x = vx[a] + (vx[b] - vx[a]) * u + (vx[c] - vx[a]) * v, y = vy[a] + (vy[b] - vy[a]) * u + (vy[c] - vy[a]) * v;
      const looks = { walks: Math.floor(rng.next() * 3), rags: Math.floor(rng.next() * 5), hair: Math.floor(rng.next() * 5), left: rng.next() < 0.5 };
      if (clear.people.some((p) => Math.hypot(p[0] - x, p[1] - y) < R.byDay.clearOfPeople) || nearestOn(clear.way, x, y).d < R.byDay.clearOfWay) continue;
      out.push({ x, y, ...looks });
    }
  }
  return out;
}

/** The morning on the High Street, just as it was placed by hand. */
export function openingScene(nav: Nav): Game {
  const at = scene.people.map((p) => p.at as [number, number]);
  const people: Person[] = scene.people.map((p, i) => ({ who: p.who, x: at[i][0], y: at[i][1], way: i > 0 ? [...at[i - 1]] : [], walked: 0, left: false, moving: false }));
  // the way they came this morning, from home to the last of them
  let string = [...(scene.home as [number, number])];
  for (const [x, y] of [...scene.cameBy, at[at.length - 1]]) {
    const leg = findRoute(nav, string[string.length - 2], string[string.length - 1], x, y)!;
    for (let i = 2; i < leg.pts.length; i += 2) string = extend(string, leg.pts[i], leg.pts[i + 1]);
  }
  const nests: Nest[] = scene.nests.map((n) => ({ id: n.id, called: n.called, door: n.door as [number, number], asleep: n.asleep, known: n.known, stirring: 0 }));
  const placed: Placed[] = scene.wanderers.map((w) => ({ x: w.at[0], y: w.at[1], walks: WALKS.indexOf(w.walks), rags: w.rags, hair: w.hair, left: w.left }));
  const dead = [...placed, ...scatter(nav, scene.seed, { people: at, way: string })].map((p, i) => wanderer(i, scene.seed, p));
  const game: Game = {
    street: { clock: scene.clock, people, dead, nests, nextId: dead.length },
    mode: "still", order: null, tags: null, best: null, said: null, sayFor: 0, string, steps: 0, close: [],
  };
  return hearNests(game, nav);
}
