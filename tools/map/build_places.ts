// Works out, for every place in tools/map/places/NAME.txt, where its door is, where people stand outside it, how big it
// is inside and how far it is from home, and writes them for the game (src/content/world/NAME.json). The list of
// places and what they're called is written by hand; everything here is measured from the map.
// usage: npx vite-node tools/map/build_places.ts marlbrook
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { readMap, type Piece } from "../../src/map/mapData";
import { HOME, withHome } from "../../src/street/home";
import { findRoute, locate, locateKind, nearest, readGround, routeLength } from "../../src/walk/nav";

const name = process.argv[2] ?? "marlbrook";
const at = (f: string) => new URL(`../../${f}`, import.meta.url);
const map = readMap(JSON.parse(readFileSync(at(`public/maps/${name}.json`), "utf8")));
const nav = withHome(readGround(new Uint8Array(gunzipSync(readFileSync(at(`public/maps/${name}.nav.gz`))))));
const rows = (f: string) => readFileSync(at(`tools/map/places/${f}.txt`), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|").map((s) => s.trim()));
const r1 = (n: number) => Math.round(n * 10) / 10;
const home = locate(nav, HOME.gate[0] + 10, HOME.gate[1] - 6);
const main = nav.comp[home >= 0 ? home : nearest(nav, HOME.gate[0], HOME.gate[1])!.t];

const corners = (p: Piece) => {
  const r = p.rings[0], out: [number, number][] = [];
  for (let i = 0; i < r.length; i += 2) out.push([r[i], r[i + 1]]);
  return out;
};
const areaOf = (c: [number, number][]) => c.reduce((a, [x, y], i) => a + x * c[(i + 1) % c.length][1] - y * c[(i + 1) % c.length][0], 0) / 2;
const middleOf = (c: [number, number][]): [number, number] => {
  let a = 0, x = 0, y = 0;
  c.forEach(([ax, ay], i) => {
    const [bx, by] = c[(i + 1) % c.length], k = ax * by - bx * ay;
    a += k;
    x += (ax + bx) * k;
    y += (ay + by) * k;
  });
  return [x / (3 * a), y / (3 * a)];
};

/** The smallest box that fits round a building, at whatever angle: how long, how wide and which way it lies. */
function boxOf(c: [number, number][]): { long: number; wide: number; turn: number } {
  let best = { long: 0, wide: 0, turn: 0, a: Infinity };
  c.forEach(([ax, ay], i) => {
    const [bx, by] = c[(i + 1) % c.length], l = Math.hypot(bx - ax, by - ay);
    if (l < 1) return;
    const ux = (bx - ax) / l, uy = (by - ay) / l, us = c.map(([x, y]) => x * ux + y * uy), vs = c.map(([x, y]) => -x * uy + y * ux);
    const w = Math.max(...us) - Math.min(...us), h = Math.max(...vs) - Math.min(...vs);
    if (w * h < best.a) best = { long: Math.max(w, h), wide: Math.min(w, h), turn: w >= h ? Math.atan2(uy, ux) : Math.atan2(ux, -uy), a: w * h };
  });
  return best;
}

/** How far it is from here to the nearest street, looking straight out from the door. */
function street(x: number, y: number, nx: number, ny: number): number {
  for (let d = 0; d <= 60; d += 1.5) if (locateKind(nav, x + nx * d, y + ny * d) === 0) return d;
  return 90;
}

/** The best spot for a door: on a long side, close to a street, on the side of the building we can see if there's a choice. */
function doorOf(p: Piece) {
  const c = corners(p), turned = areaOf(c) > 0 ? 1 : -1;
  let best: { score: number; door: [number, number]; stand: [number, number]; out: [number, number] } | null = null;
  c.forEach(([ax, ay], i) => {
    const [bx, by] = c[(i + 1) % c.length], l = Math.hypot(bx - ax, by - ay);
    if (l < 4) return;
    const nx = ((by - ay) / l) * turned, ny = (-(bx - ax) / l) * turned;
    for (const u of [0.5, 0.35, 0.65]) {
      const x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
      for (let d = 1; d < 12; d += 0.5) {
        const t = locate(nav, x + nx * d, y + ny * d);
        if (t < 0 || nav.comp[t] !== main) continue;
        const far = street(x + nx * d, y + ny * d, nx, ny), score = far + (ny > 0.25 ? 0 : 14) + d * 2 - Math.min(12, l / 4) + Math.abs(u - 0.5) * 6;
        if (!best || score < best.score) best = { score, door: [x, y], stand: [x + nx * (d + 1), y + ny * (d + 1)], out: [nx, ny] };
        break;
      }
    }
  });
  return best as { score: number; door: [number, number]; stand: [number, number]; out: [number, number] } | null;
}

const from = nearest(nav, HOME.gate[0] + 8, HOME.gate[1] - 8, main)!;
const wrong: string[] = [];
const measure = (id: string, spec: string) => {
  if (spec.startsWith("@")) {
    const [x, y] = spec.slice(1).split(",").map(Number), s = nearest(nav, x, y, main)!;
    return { pieces: [] as number[], middle: [x, y], door: [s.x, s.y], stand: [s.x, s.y], out: [0, 1], area: 0, floors: 1, long: 60, wide: 44, turn: 0, at: s };
  }
  const pieces = spec.split(",").map(Number), p = map.pieces[pieces[0]], c = corners(p), b = boxOf(c), d = doorOf(p);
  const [x, y] = middleOf(c), dd = d ?? { door: [x, p.y1] as [number, number], stand: [x, p.y1 + p.lift + 2] as [number, number], out: [0, 1] as [number, number] };
  if (!d) wrong.push(`${id}: no way to a door`);
  const s = nearest(nav, dd.stand[0], dd.stand[1], main)!;
  return { pieces, middle: [x, y], door: dd.door, stand: [s.x, s.y], out: dd.out, area: pieces.reduce((a, i) => a + Math.abs(areaOf(corners(map.pieces[i]))) / 4, 0), floors: Math.max(1, Math.round(p.lift / 0.44 / 3.2)), long: b.long, wide: b.wide, turn: b.turn, at: s };
};
const shape = (m: ReturnType<typeof measure>) => ({
  middle: m.middle.map(r1),
  door: m.door.map(r1),
  stand: m.stand.map(r1),
  out: m.out.map((n) => Math.round(n * 100) / 100),
  pieces: m.pieces,
  area: Math.round(m.area),
  floors: m.floors,
  long: Math.round(m.long / 2),
  wide: Math.round(m.wide / 2),
  turn: Math.round((m.turn * 180) / Math.PI),
});

const places = rows(name).map(([id, kind, called, where, spec]) => {
  const m = measure(id, spec), way = findRoute(nav, from.x, from.y, m.at.x, m.at.y);
  if (!way) wrong.push(`${id}: no way there from home`);
  return { id, kind, called, where, ...shape(m), far: way ? Math.round(routeLength(way.pts)) : 9999 };
});
const near = rows(`${name}.home`).map(([id, called, spec]) => ({ id, called, ...shape(measure(id, spec)) }));
const grounds = JSON.parse(readFileSync(at(`src/content/world/${name}.camps.json`), "utf8")) as Record<string, { gate: [number, number]; middle: [number, number] }>;
const camps = Object.entries(grounds).filter(([, c]) => c.gate).map(([id, c]) => {
  // outside the gate: straight out from the middle, far enough to be clear of the wall
  const l = Math.hypot(c.gate[0] - c.middle[0], c.gate[1] - c.middle[1]), s = nearest(nav, c.gate[0] + ((c.gate[0] - c.middle[0]) / l) * 14, c.gate[1] + ((c.gate[1] - c.middle[1]) / l) * 14, main)!;
  const way = findRoute(nav, from.x, from.y, s.x, s.y);
  if (!way) wrong.push(`${id}: no way there from home`);
  return { id, stand: [r1(s.x), r1(s.y)], far: way ? Math.round(routeLength(way.pts)) : 9999 };
});
// every other building the wall could ever reach: nobody's named these, so they're known by their street
const named = JSON.parse(readFileSync(at(`src/content/world/${name}.streets.json`), "utf8")) as Record<string, number[][]>;
const onStreet = (x: number, y: number) => {
  let best = "", d = 220;
  for (const [n, l] of Object.entries(named)) for (const c of l) for (let i = 0; i + 3 < c.length; i += 2) {
    const [ax, ay, bx, by] = c.slice(i, i + 4), ll = (bx - ax) ** 2 + (by - ay) ** 2, u = ll ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ll)) : 0, dd = Math.hypot(ax + (bx - ax) * u - x, ay + (by - ay) * u - y);
    if (dd < d) [d, best] = [dd, n];
  }
  return best;
};
const spoken = new Set([...places, ...near].flatMap((p) => p.pieces)), REACH = 620;
const lots = map.pieces.flatMap((p, i) => {
  if (spoken.has(i)) return [];
  const c = corners(p), m = middleOf(c), big = Math.abs(areaOf(c)) / 4;
  if (big < 22 || Math.hypot(m[0] - HOME.middle[0], m[1] - HOME.middle[1]) > REACH) return [];
  const s = shape(measure(`b${i}`, String(i)));
  return [[i, ...s.middle, ...s.door, ...s.stand, ...s.out, s.area, s.floors, s.long, s.wide, s.turn, onStreet(s.door[0] + s.out[0] * 10, s.door[1] + s.out[1] * 10)]];
});
wrong.splice(0, wrong.length, ...wrong.filter((x) => !/^b\d/.test(x))); // a shed with no way in is only a shed
const one = (o: object) => "    " + JSON.stringify(o);
writeFileSync(
  at(`src/content/world/${name}.places.json`),
  `{\n  "about": "Made by tools/map/build_places.ts from the hand-written lists in tools/map/places. Don't edit by hand.",\n  "places": [\n${places.map(one).join(",\n")}\n  ],\n  "near": [\n${near.map(one).join(",\n")}\n  ],\n  "camps": [\n${camps.map(one).join(",\n")}\n  ],\n  "lots": [\n${lots.map(one).join(",\n")}\n  ]\n}\n`,
);
for (const p of [...places].sort((a, b) => a.far - b.far)) console.log(`${p.id.padEnd(15)} ${p.kind.padEnd(9)} ${String(Math.round(p.far / 2)).padStart(5)} m  ${String(p.area).padStart(5)} m2 x${p.floors}  ${p.long}x${p.wide} turn ${p.turn}  door ${p.door} out ${p.out}`);
for (const c of camps) console.log(c.id, Math.round(c.far / 2), "m", c.stand);
console.log(places.length, "places,", near.length, "buildings near home,", lots.length, "more within reach");
if (wrong.length) console.log("TROUBLE:\n" + wrong.join("\n"));
