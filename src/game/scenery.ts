// What the town's map should look like just now, worked out from the world: every camp with its wall, its yard and its
// colour, the roofs the dead are known to sleep under, and the doors that stand open.
import type { CampLook, Scenery, Stuff, Thing, Tint } from "../camp/look";
import { placed, type Ground, type Want } from "../camp/yard";
import type { Dress } from "../map/dress";
import { dayOf, lying, ofYear, seasonOf, weatherOf } from "../world/calendar";
import { likeOf } from "../world/camps";
import { GROUNDS, kindOf, LOTS, PLACES } from "../world/content";
import { bedsOf, buildingOf, cornersOf, YARD_AS } from "../world/home";
import { inside, onRing } from "../world/land";
import { heads } from "../world/people";
import { POSTS, type P, type Post, type Temper, type World } from "../world/types";
import type { Sign } from "./messages";
import type { Stakes } from "./types";

const STUFF: Record<Temper, Stuff> = { holdouts: "stone", boats: "boats", guards: "boxes", gang: "brick", believers: "stone", machines: "plate", rest: "stone" };
export const tintOf = (w: World, id: string): Tint => {
  const c = w.camps[id];
  return c.war != null || likeOf(w, id) < -45 ? "red" : c.pacts.some((p) => p.kind !== "trade") || likeOf(w, id) > 45 ? "green" : "violet";
};

/** Points along the wall for lamps and towers, evenly, the first by the gate. */
function along(ring: readonly P[], gate: P, n: number, first: number): P[] {
  const sides = ring.map((p, i) => Math.hypot(ring[(i + 1) % ring.length][0] - p[0], ring[(i + 1) % ring.length][1] - p[1])), long = sides.reduce((a, b) => a + b, 0), out: P[] = [];
  const at = (d: number): P => {
    d = ((d % long) + long) % long;
    for (let i = 0; i < ring.length; i++) {
      if (d <= sides[i]) return [ring[i][0] + ((ring[(i + 1) % ring.length][0] - ring[i][0]) * d) / (sides[i] || 1), ring[i][1] + ((ring[(i + 1) % ring.length][1] - ring[i][1]) * d) / (sides[i] || 1)];
      d -= sides[i];
    }
    return ring[0];
  };
  let g = 0, best = Infinity;
  const on = onRing(ring, ...gate);
  for (let d = 0; d < long; d += 2) { const [x, y] = at(d), far = Math.hypot(x - on[0], y - on[1]); if (far < best) [best, g] = [far, d]; }
  // either side of the gate first, then half way round, then the quarters: a new one never moves the others
  const order = [0, 1 / 2, 1 / 4, 3 / 4, 1 / 8, 5 / 8, 3 / 8, 7 / 8, 1 / 16, 9 / 16, 5 / 16];
  for (let k = 0; k < n; k++) out.push(k === 0 ? at(g + first) : at(g - first + (long - 2 * first) * (order[k - 1] ?? 0) * -1));
  return out.map(([x, y]) => [Math.round(x), Math.round(y)]);
}

/** Where everything stood in the yards when they were last drawn, so nothing jumps about when something's added. */
export type Yards = Record<string, Thing[]>;

function keepYard(g: Ground, wants: (Want & { n: number; m?: number })[], had: Thing[]): Thing[] {
  const out: Thing[] = [], left = [...had];
  for (const want of wants) {
    const i = left.findIndex((t) => t.what === want.what), spot = i >= 0 ? left.splice(i, 1)[0] : placed(g, want, [...out, ...left]);
    if (spot) out.push({ what: want.what, x: spot.x, y: spot.y, n: want.n, ...(want.m === undefined ? {} : { m: want.m }) });
  }
  return out;
}

const some = (v: number, ...steps: number[]) => steps.filter((s) => v >= s).length;
/** What's in your own yard: everything you've built, and a little of how you're doing. */
function yourWants(w: World): (Want & { n: number; m?: number })[] {
  const h = w.home, y = h.yard, out: (Want & { n: number; m?: number })[] = [], winter = seasonOf(dayOf(w.t)) === "winter", glass = y.glass * 4;
  out.push({ what: "cloth", at: [2036, 9140], n: 1 });
  for (let k = 0; k * 3 < y.beds; k++) out.push({ what: "beds", at: k ? undefined : [2062, 9122], by: [2062, 9130], n: Math.min(3, y.beds - k * 3), m: Math.max(0, Math.min(3, glass - k * 3)) || (winter ? -1 : 0) });
  for (let k = 0; k * 3 < y.tanks; k++) out.push({ what: "tanks", at: k ? undefined : [2136, 9190], by: [2136, 9190], n: Math.min(3, y.tanks - k * 3) });
  const wood = some(h.stores.timber, 4, 30, 70, 130);
  if (wood) out.push({ what: "wood", at: [2160, 9160], n: Math.min(3, wood) });
  const crates = some(h.stores.food + h.stores.parts * 2, 30, 90, 200, 360);
  if (crates) out.push({ what: "crates", at: [2090, 9212], by: [2090, 9200], n: Math.min(3, crates) });
  if (y.well) out.push({ what: "well", by: [2110, 9180], n: 1 });
  for (let k = 0; k < y.stove; k++) out.push({ what: "stove", by: [h.fire[0] - 18, h.fire[1] + 6], n: 1 });
  for (let k = 0; k < Math.min(8, Math.ceil((heads(w) - bedsOf(w)) / 4)); k++) out.push({ what: "tent", by: [h.fire[0] - 20, h.fire[1] + 20], n: k });
  if (h.tally.buried) out.push({ what: "graves", at: [2050, 9246], off: h.gate, n: Math.min(7, h.tally.buried) });
  h.works.filter((x) => YARD_AS[x.what]).slice(0, 3).forEach((x) => out.push({ what: "site", by: [2100, 9160], n: Math.round((x.done / Math.max(0.1, x.need)) * 10) }));
  return out;
}
function theirWants(id: string, temper: Temper, people: number, middle: P): (Want & { n: number; m?: number })[] {
  if (temper === "machines") return [{ what: "racks", by: middle, n: 3 }, { what: "racks", by: middle, n: 2 }, { what: "crates", by: middle, n: 3 }];
  const out: (Want & { n: number; m?: number })[] = [{ what: "cloth", by: middle, n: 1 }, { what: "crates", by: middle, n: 3 }, { what: "tanks", by: middle, n: temper === "boats" ? 3 : 2 }];
  if (temper !== "gang") out.push({ what: "beds", by: middle, n: 3 });
  for (let k = 0; k < Math.min(4, Math.ceil(people / 9)); k++) out.push({ what: "tent", by: middle, n: k + id.length });
  return out;
}

/** How long a flag stays where the wall gave way: a fortnight. */
export const FLAGGED = 14 * 24;
const bad = (health: number, broken: boolean): 0 | 1 | 2 | 3 => (broken ? 3 : health > 62 ? 0 : health > 34 ? 1 : 2);

/** How the ground looks today. While the days are flying by it only goes with the seasons, not with every shower. */
export function dressOf(w: World, flying: boolean): Dress {
  const day = dayOf(w.t), n = ofYear(day), { rain } = weatherOf(w, day);
  if (lying(w, day)) return "snow";
  if (n < 59 || n >= 334) return "winter";
  if (rain > 0 && !flying) return "wet";
  return n < 120 ? "spring" : n < 151 ? "may" : n < 273 ? "hot" : "plain";
}
export function sceneryOf(w: World, stakes: Stakes | null, yards: Yards, open: (x: number, y: number) => boolean, flying = false): Scenery {
  const h = w.home, roofs = h.taken.flatMap((t) => buildingOf(t.id).pieces);
  yards.home = keepYard({ ...h, open }, yourWants(w), yards.home ?? []);
  const camps: CampLook[] = [{
    id: "home", ring: h.ring, gate: h.gate, middle: h.middle, fire: h.fire, tint: "blue", stuff: "yours", gone: !!w.over, lit: h.lit, mast: w.radio, panels: h.yard.panels, roofs, owned: h.taken.filter((t) => !inside(h.ring, ...buildingOf(t.id).middle)).map((t) => cornersOf(t.id)), stakes: stakes ? null : (h.plan?.ring ?? null),
    posts: Object.fromEntries(POSTS.map((p) => [p, { tier: h.wall[p].tier, bad: bad(h.wall[p].health, h.wall[p].health <= 0 || (h.wall[p].gaveWay !== null && h.wall[p].health < 12)), patched: h.wall[p].gaveWay !== null }])) as CampLook["posts"],
    things: yards.home, lamps: along(h.ring, h.gate, h.yard.lamps, 13), towers: along(h.ring, h.gate, h.yard.towers, 34), traps: POSTS.slice(0, h.yard.traps),
    flags: POSTS.filter((p) => h.wall[p].gaveWay !== null && w.t - h.wall[p].gaveWay! < FLAGGED),
  }];
  for (const [id, g] of Object.entries(GROUNDS)) {
    const c = w.camps[id];
    if (!c) continue;
    const health = bad(c.wall + 14, false);
    yards[id] = keepYard({ ...g, open }, theirWants(id, c.temper, c.people, g.middle), yards[id] ?? []);
    camps.push({
      id, ring: g.ring, gate: g.gate, middle: g.middle, fire: g.fire, tint: c.gone ? null : tintOf(w, id), stuff: STUFF[c.temper], gone: !!c.gone, lit: true, mast: false, panels: 0, roofs: [], owned: [], stakes: null,
      posts: Object.fromEntries(POSTS.map((p) => [p, { tier: g.tier, bad: health, patched: false }])) as Record<Post, CampLook["posts"][Post]>,
      things: c.gone ? [] : yards[id], lamps: along(g.ring, g.gate, 5, 13), towers: [], traps: [], flags: [],
    });
  }
  const nests: number[] = [], doors: Scenery["doors"] = [], taken = new Set(h.taken.map((t) => t.id));
  for (const p of PLACES) {
    const s = w.places[p.id];
    if (!s || taken.has(p.id)) continue;
    if (s.asleep > 0 && (s.known >= 2 || s.heard)) nests.push(...p.pieces);
    if (s.open || s.been || s.asleep > 5) doors.push({ x: p.door[0], y: p.door[1], out: p.out, dead: s.asleep > 5 });
  }
  for (const l of LOTS) {
    const s = w.places[l.id];
    if (!s || taken.has(l.id)) continue;
    if (s.asleep > 0 && (s.known >= 2 || s.heard)) nests.push(...l.pieces);
  }
  return { camps, nests, doors, dress: dressOf(w, flying), sky: flying ? "clear" : weatherOf(w, dayOf(w.t)).sky };
}
const DEAREST = ["water", "medicine", "food", "weapons", "charge", "keys", "tools"];
/** The boards on the map: what's where, so far as anybody knows. Places of a kind close together share one. */
export function signsOf(w: World): Sign[] {
  const out: Sign[] = [], order = (p: (typeof PLACES)[number]) => DEAREST.indexOf(kindOf(p.id).sign ?? "");
  for (const p of [...PLACES].filter((q) => kindOf(q.id).sign || w.places[q.id].mine).sort((a, b) => order(a) - order(b))) {
    const s = w.places[p.id], what = s.known ? (kindOf(p.id).sign ?? "") : "";
    if (inCamp(p.middle)) continue;
    if (out.some((o) => o.what === what && !!o.own === s.mine && Math.hypot(o.x - p.middle[0], o.y - p.middle[1]) < 60) || out.some((o) => Math.hypot(o.x - p.middle[0], o.y - p.middle[1]) < 14)) continue;
    out.push({ id: p.id, x: p.middle[0], y: p.middle[1], what, ...(s.known === 3 && !s.mine ? { done: true } : {}), ...(s.mine ? { own: true } : {}) });
  }
  return out;
}
const inCamp = (at: P) => Object.values(GROUNDS).some((g) => inside(g.ring, at[0], at[1]));
