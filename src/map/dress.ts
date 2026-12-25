// What the time of year does to the look of the town (agreed: art/map/seasons.png; bible 14.1). Weather's a layer on the
// agreed ground: which is paler and which darker never changes, and every colour is still one of the palette's, so a
// shadow is still one step darker whatever's lying on the ground.
import { col, darker } from "./palette";
import type { GroundKind } from "./mapData";

/** plain; the green flush after the rains, and what's left of it in May; high summer; wet through; winter; the white week */
export type Dress = "plain" | "spring" | "may" | "hot" | "wet" | "winter" | "snow";
export interface Wears {
  open: number;
  ground: Record<Exclude<GroundKind, "road">, number>;
  road: number;
  /** the road's edge facing down the map */
  kerb: number;
  /** what lies along the top edge of a road: water running off, or snow pushed aside */
  gutter: number | null;
  /** a wall or a roof, from its colour on an ordinary day */
  top(px: number): number;
  /** a roof pitched to the sun and away from it, its ridge, its edge, and a flat one, if they aren't the usual colours */
  roof: { lit: number; dark: number; ridge: number; edge: number; flat: number; far: number } | null;
  /** along the top of every roof, where the sun catches it */
  glare: number | null;
  /** what's in the dips: the ground where water lies in winter, green comes in spring and the mud cracks in summer */
  dip: { fill: number; rim: number; size: number; cracks: number | null } | null;
}

const as = (names: Record<string, string>) => Object.fromEntries(Object.entries(names).map(([k, v]) => [k, col(v)])) as Wears["ground"];
const same = (px: number) => px;
const PLAIN: Wears = {
  open: col("sand:3"), ground: as({ green: "sand:2", water: "sea:2", park: "dust:2", pave: "sand:4", ped: "dust:5" }), road: col("dust:1"), kerb: col("dust:0"),
  gutter: null, top: same, roof: null, glare: null, dip: null,
};
const wetter = (w: Wears["ground"]) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, k === "water" ? v : darker(v)])) as Wears["ground"];
export const DRESS: Record<Dress, Wears> = {
  plain: PLAIN,
  spring: { ...PLAIN, dip: { fill: col("olive:2"), rim: col("olive:3"), size: 1, cracks: null } },
  may: { ...PLAIN, dip: { fill: col("olive:3"), rim: col("sand:2"), size: 0.7, cracks: null } },
  // the grey goes out of everything, and the mud dries into plates
  hot: { ...PLAIN, ground: { ...PLAIN.ground, park: col("sand:1"), ped: col("sand:4") }, road: col("sand:0"), kerb: col("ink:3"), glare: col("sand:4"), dip: { fill: col("sand:2"), rim: col("sand:1"), size: 1, cracks: col("sand:0") } },
  // one step darker all over, with water in every gutter
  wet: { ...PLAIN, open: darker(PLAIN.open), ground: wetter(PLAIN.ground), road: darker(PLAIN.road), kerb: col("sea:3"), gutter: col("sea:3"), top: darker, dip: { fill: col("sea:2"), rim: col("sea:4"), size: 0.7, cracks: null } },
  // the warm sand goes grey
  winter: { ...PLAIN, open: col("dust:3"), ground: as({ green: "dust:2", water: "sea:2", park: "dust:2", pave: "dust:4", ped: "dust:4" }), top: darker, dip: { fill: col("sea:2"), rim: col("sea:4"), size: 1.25, cracks: null } },
  // roofs and gardens white, roads trodden dark
  snow: {
    ...PLAIN, open: col("dust:5"), ground: as({ green: "dust:5", water: "sea:5", park: "dust:5", pave: "dust:5", ped: "dust:5" }), kerb: col("dust:3"), gutter: col("dust:3"),
    roof: { lit: col("dust:5"), dark: col("dust:4"), ridge: col("dust:5"), edge: col("dust:3"), flat: col("dust:4"), far: col("dust:4") }, dip: { fill: col("sea:5"), rim: col("sea:4"), size: 0.8, cracks: null },
  },
};

const veiled = new Map<number, number>();
/** Through blowing sand: only the biggest shapes, one pale and one a little less so. */
export function blown(px: number): number {
  let out = veiled.get(px);
  if (out === undefined) veiled.set(px, (out = (px & 255) * 0.299 + ((px >>> 8) & 255) * 0.587 + ((px >>> 16) & 255) * 0.114 < 150 ? col("sand:3") : col("sand:4")));
  return out;
}

/** The dips: one in so many squares of the town, always the same ones. Map units. */
const CELL = 92;
export interface Dip {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
const hash = (a: number, b: number, c: number) => {
  let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(c + 7, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function dipsIn(x0: number, y0: number, x1: number, y1: number): Dip[] {
  const out: Dip[] = [];
  for (let j = Math.floor((y0 - 12) / CELL); j <= Math.floor((y1 + 12) / CELL); j++)
    for (let i = Math.floor((x0 - 24) / CELL); i <= Math.floor((x1 + 24) / CELL); i++) {
      if (hash(i, j, 1) > 0.5) continue;
      const rx = 7 + hash(i, j, 2) * 8;
      out.push({ x: (i + 0.2 + hash(i, j, 3) * 0.6) * CELL, y: (j + 0.2 + hash(i, j, 4) * 0.6) * CELL, rx, ry: rx * (0.3 + hash(i, j, 5) * 0.14) });
    }
  return out;
}
/** Mud dried into plates, drawn once by hand and laid side by side. */
const PLATES = [
  "..#......#.....#........",
  "..#......#.....#.......#",
  "###.....#.......#....##.",
  "...##..#.........#.##...",
  ".....##...........#.....",
  "......#..........#......",
  "......##........#.......",
  ".....#..###...##........",
  "#...#......###..#......#",
  ".###........#....##...#.",
  "..#.........#......###..",
  "..#..........#......#...",
];
export const cracked = (x: number, y: number) => PLATES[((y % 12) + 12) % 12][((x % 24) + 24) % 24] === "#";
